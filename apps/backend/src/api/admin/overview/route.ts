import type { AuthenticatedMedusaRequest, MedusaResponse } from "@medusajs/framework/http";
import { ContainerRegistrationKeys } from "@medusajs/framework/utils";
import { integration } from "../../../lib/integrations";
import { waiting } from "../../../lib/overview";
import { isTest, listOrders, toShip } from "../../../lib/shop-orders";
import { soldOutIds } from "../../../lib/shop-products";
import { emailsOn } from "../../../lib/send-email";
import { RING_PRODUCT } from "../../../workflows/add-ring-to-cart";

const FIELDS = ["id", "display_id", "status", "created_at", "total", "payment_status", "fulfillment_status", "shipping_address.first_name", "shipping_address.last_name", "payment_collections.payments.provider_id"];
const ITEMS = ["items.product_id", "items.product_title", "items.thumbnail", "items.quantity", "items.unit_price"];
/** The calendar day in India, as 2026-12-17. */
const dayOf = (d: string | number | Date) => new Date(+new Date(d) + 5.5 * 3_600_000).toISOString().slice(0, 10);
const DAYS = 30, MAX = 1000;

/** Everything the Home page shows, in one call. */
export async function GET(req: AuthenticatedMedusaRequest, res: MedusaResponse) {
  // Midnight in India, so every bar is a whole day.
  const today = +new Date(`${dayOf(Date.now())}T00:00:00+05:30`), since = (n: number) => today - (n - 1) * 86_400_000;
  const query = req.scope.resolve(ContainerRegistrationKeys.QUERY);
  const orders = async (filters: object, take: number, more: string[] = []) => (await listOrders(req.scope, [...FIELDS, ...more], filters, take)).rows.map((o) => ({ ...o, test: isTest(o) }));
  const [me, recent, open, both, soldOut, photos, counts] = await Promise.all([
    query.graph({ entity: "user", fields: ["first_name"], filters: { id: req.auth_context.actor_id } }),
    orders({}, 6), orders({ status: "pending" }, MAX), orders({ created_at: { $gte: new Date(since(2 * DAYS)) } }, 2 * MAX, ITEMS),
    soldOutIds(req.scope),
    query.graph({ entity: "product", fields: ["id", "title", "external_id"], filters: { thumbnail: null as never } }).then(({ data }) => ({ data: data.filter((p) => p.external_id !== RING_PRODUCT).map(({ id, title }) => ({ id, title })) })),
    waiting(req.scope),
  ]);
  const month = both.filter((o) => +new Date(o.created_at) >= since(DAYS)), real = month.filter((o) => !o.test && o.status !== "canceled"), sum = (l: any[]) => l.reduce((s, o) => s + Number(o.total), 0);
  const days = Array.from({ length: DAYS }, (_, i) => ({ day: dayOf(since(DAYS - i)), total: 0, orders: 0 })), at = new Map(days.map((d) => [d.day, d]));
  for (const o of real) { const d = at.get(dayOf(o.created_at)); if (d) { d.total += Number(o.total); d.orders += 1; } }
  const sold = new Map<string, { id: string; title: string; thumbnail: string | null; quantity: number; total: number }>();
  for (const i of real.flatMap((o) => o.items ?? []).filter((x: any) => x?.product_id)) { const s = sold.get(i.product_id) ?? { id: i.product_id, title: i.product_title, thumbnail: i.thumbnail, quantity: 0, total: 0 }; s.quantity += Number(i.quantity); s.total += Number(i.quantity) * Number(i.unit_price); sold.set(i.product_id, s); }
  res.json({
    name: me.data[0]?.first_name ?? "", ...counts, to_ship: open.filter((o) => !o.test && toShip(o)).length, sold_out: soldOut.length,
    sales: { total: sum(real), orders: real.length, before: sum(both.filter((o) => +new Date(o.created_at) < since(DAYS) && !o.test && o.status !== "canceled")), days, tests: month.filter((o) => o.test).length },
    best: [...sold.values()].sort((a, b) => b.quantity - a.quantity || b.total - a.total).slice(0, 5),
    recent: recent.map((o) => ({ id: o.id, number: o.display_id, created_at: o.created_at, total: Number(o.total), test: o.test, customer: [o.shipping_address?.first_name, o.shipping_address?.last_name].filter(Boolean).join(" "), state: o.status === "canceled" ? "canceled" : o.fulfillment_status })),
    no_photo: photos.data.map((p) => ({ id: p.id, title: p.title })),
    payments: !!(await integration("razorpay")), emails: await emailsOn(), courier: !!(await integration("shiprocket")), invoices: !!(await integration("invoice")),
  });
}
