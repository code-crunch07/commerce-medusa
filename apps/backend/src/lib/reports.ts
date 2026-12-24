import type { MedusaContainer } from "@medusajs/framework/types";
import { ContainerRegistrationKeys } from "@medusajs/framework/utils";
import { extras } from "./extras";
import { invalid } from "./fields";
import { valuesOf } from "./integrations";
import { CODES, type Seller, taxLines } from "./invoice";
import { isTest, listOrders } from "./shop-orders";
import { available, rupeePrice, stockIds, stockLeft, VARIANT } from "./shop-products";

const DAY = 86_400_000, STEP = 500, MAX = 20_000, round = (n: number) => Math.round(n * 100) / 100;
/** The calendar day in India, as 2026-12-17. */
const dayOf = (d: string | number | Date) => new Date(+new Date(d) + 5.5 * 3_600_000).toISOString().slice(0, 10), start = (day: string) => +new Date(`${day}T00:00:00+05:30`);
const BASE = ["id", "display_id", "status", "created_at", "total", "payment_collections.payments.provider_id"];
const FULL = [...BASE, "email", "payment_collections.payments.refunds.amount", "items.*", "items.total", "items.tax_total", "items.tax_lines.*", "shipping_methods.*", "shipping_methods.total", "shipping_methods.tax_total", "shipping_methods.tax_lines.*", "shipping_address.*", "billing_address.*"];

async function ordersIn(c: MedusaContainer, fields: string[], from: number, to: number) {
  const all: any[] = [];
  for (let skip = 0; ; skip += STEP) {
    const { rows } = await listOrders(c, fields, { created_at: { $gte: new Date(from), $lt: new Date(to) } }, STEP, skip); all.push(...rows);
    if (rows.length < STEP) return all;
    if (all.length >= MAX) throw invalid("There are too many orders in this period. Choose a shorter one.");
  }
}
export function period(q: Record<string, unknown>) {
  const ok = (v: unknown): v is string => typeof v === "string" && /^\d{4}-\d{2}-\d{2}$/.test(v) && !Number.isNaN(start(v)) && dayOf(start(v)) === v, today = dayOf(Date.now());
  if (!ok(q.from) || !ok(q.to)) throw invalid("Choose a first and last day.");
  const to = q.to > today ? today : q.to;
  if (q.from > to) throw invalid("The first day must be before the last day, and not in the future.");
  if (start(to) - start(q.from) > 366 * DAY) throw invalid("Choose a period of one year or less.");
  return { from: q.from, to };
}
type Sum = { taxable: number; cgst: number; sgst: number; igst: number; tax: number; total: number };
const add = <K,>(m: Map<K, Sum & Record<string, any>>, k: K, more: Record<string, unknown>, x: Sum, qty = 0) => { const s = m.get(k) ?? m.set(k, { ...more, qty: 0, taxable: 0, cgst: 0, sgst: 0, igst: 0, tax: 0, total: 0 }).get(k)!; s.qty += qty; for (const f of ["taxable", "cgst", "sgst", "igst", "tax", "total"] as const) s[f] = round(s[f] + x[f]); };

/** Sales from one day to another, both included, by the calendar in India. Test and cancelled orders are left out. */
export async function report(c: MedusaContainer, { from, to }: { from: string; to: string }) {
  const a = start(from), z = start(to) + DAY, query = c.resolve(ContainerRegistrationKeys.QUERY);
  const [rows, earlier, { data: catalogue }, { values: gst }] = await Promise.all([
    ordersIn(c, FULL, a, z), ordersIn(c, BASE, a - (z - a), a),
    query.graph({ entity: "product", fields: ["id", "title", "thumbnail", "status", "hs_code", "categories.name", "categories.parent_category_id", "categories.parent_category.name", ...VARIANT.map((f) => `variants.${f}`)] }), valuesOf("invoice"),
  ]);
  const real = (l: any[]) => l.filter((o) => o.status !== "canceled" && !isTest(o)), orders = real(rows).sort((x, y) => +new Date(x.created_at) - +new Date(y.created_at)), before = real(earlier), sum = (l: any[]) => round(l.reduce((s, o) => s + Number(o.total), 0));
  const refunds = (o: any) => round((o.payment_collections ?? []).flatMap((p: any) => p.payments ?? []).flatMap((p: any) => p.refunds ?? []).reduce((s: number, r: any) => s + Number(r.amount), 0));
  // Up to two months day by day, longer periods month by month.
  const monthly = z - a > 62 * DAY, key = (d: string) => (monthly ? d.slice(0, 7) : d), bars = new Map<string, { day: string; total: number; orders: number }>();
  for (let t = a; t < z; t += DAY) { const k = key(dayOf(t)); if (!bars.has(k)) bars.set(k, { day: k, total: 0, orders: 0 }); }
  for (const o of orders) { const b = bars.get(key(dayOf(o.created_at)))!; b.total = round(b.total + Number(o.total)); b.orders++; }

  const info = new Map((catalogue as any[]).map((p) => [p.id, p])), mainOf = (p: any) => { const l = (p?.categories ?? []).filter(Boolean); return l.find((x: any) => !x.parent_category_id)?.name ?? l[0]?.parent_category?.name ?? "No category"; };
  const sold = new Map<string, { id: string; title: string; thumbnail: string | null; exists: boolean; qty: number; orders: number; total: number }>(), cats = new Map<string, { name: string; qty: number; total: number }>();
  for (const o of orders) {
    const here = new Set<string>();
    for (const i of o.items ?? []) {
      const id = i.product_id ?? i.product_title ?? i.title, p = info.get(id), s = sold.get(id) ?? sold.set(id, { id, title: p?.title ?? i.product_title ?? i.title, thumbnail: p?.thumbnail ?? i.thumbnail ?? null, exists: !!p, qty: 0, orders: 0, total: 0 }).get(id)!, n = p ? mainOf(p) : (i.metadata?.gift || i.metadata?.gift_card ? "Gift cards and wrap" : "Deleted products"), k = cats.get(n) ?? cats.set(n, { name: n, qty: 0, total: 0 }).get(n)!;
      for (const x of [s, k]) { x.qty += Number(i.quantity); x.total = round(x.total + Number(i.total)); }
      if (!here.has(id)) { here.add(id); s.orders++; }
    }
  }
  const idle = (catalogue as any[]).filter((p) => p.status === "published" && !sold.has(p.id)), left = await stockLeft(c, stockIds(idle.flatMap((p) => p.variants ?? [])));
  const unsold = idle.map((p) => { const st = (p.variants ?? []).map((v: any) => available(v, left)), prices = (p.variants ?? []).map((v: any) => Number(rupeePrice(v)?.amount)).filter((n: number) => n > 0); return { id: p.id, title: p.title, thumbnail: p.thumbnail ?? null, category: mainOf(p), price: prices.length ? Math.min(...prices) : null, stock: !st.length || st.includes(null) ? null : st.reduce((s: number, n: number) => s + n, 0) }; })
    .sort((x, y) => (y.stock ?? -1) - (x.stock ?? -1) || x.title.localeCompare(y.title));

  // GST, with the numbers from the invoices.
  const ids = orders.map((o) => o.id), dropped = rows.filter((o) => o.status === "canceled" && !isTest(o)).map((o) => o.id), [, void_invoices] = dropped.length ? await extras(c).listAndCountInvoices({ order_id: dropped }, { take: 1 }) : [[], 0], invoices = new Map((ids.length ? await extras(c).listInvoices({ order_id: ids }, { take: ids.length }) : []).map((i) => [i.order_id, i])), rates = new Map<number, any>(), hsn = new Map<string, any>(), states = new Map<string, any>(), total = new Map<string, any>();
  const list = orders.map((o) => {
    const inv = invoices.get(o.id), seller = (inv?.seller as unknown as Seller | undefined) ?? gst, state = o.shipping_address?.province || "Not given", code = CODES[state] ?? "", same = !!code && seller.gstin?.slice(0, 2) === code, o1 = new Map<string, any>();
    for (const l of taxLines(o, same, (id) => info.get(id)?.hs_code || seller.hsn || "")) {
      const half = round(l.tax / 2), x: Sum = { taxable: l.taxable, cgst: same ? half : 0, sgst: same ? half : 0, igst: same ? 0 : l.tax, tax: l.tax, total: l.total };
      add(o1, "", {}, x); add(total, "", {}, x); add(rates, l.rate, { rate: l.rate }, x); add(states, state, { state, code }, x); add(hsn, `${l.hsn}|${l.rate}`, { hsn: l.hsn, rate: l.rate }, x, l.qty);
    }
    const { qty: _, ...t } = o1.get("") ?? { taxable: 0, cgst: 0, sgst: 0, igst: 0, tax: 0, total: 0 }, b = o.billing_address ?? {}, s = o.shipping_address ?? {};
    return { id: o.id, number: o.display_id, date: dayOf(o.created_at), invoice: inv?.number ?? "", invoice_date: inv ? dayOf(inv.issued_at) : "", customer: (b.metadata?.gstin && b.company) || [s.first_name, s.last_name].filter(Boolean).join(" ") || o.email || "", gstin: b.metadata?.gstin ?? "", state, code, ...t, order_total: round(Number(o.total)), refunded: refunds(o) };
  }), biggest = (m: Map<any, any>) => [...m.values()].sort((x, y) => y.total - x.total);
  return {
    from, to, monthly, tests: rows.filter((o) => o.status !== "canceled" && isTest(o)).length, canceled: rows.filter((o) => o.status === "canceled" && !isTest(o)).length,
    sales: { total: sum(orders), orders: orders.length, items: [...sold.values()].reduce((s, p) => s + p.qty, 0), refunded: round(orders.reduce((s, o) => s + refunds(o), 0)), before: { total: sum(before), orders: before.length } },
    bars: [...bars.values()], products: [...sold.values()].sort((x, y) => y.total - x.total), categories: [...cats.values()].sort((x, y) => y.total - x.total), unsold,
    gst: { ready: !!gst.gstin, void_invoices, total: total.get("") ?? null, rates: biggest(rates), states: biggest(states), hsn: biggest(hsn), orders: list },
  };
}
