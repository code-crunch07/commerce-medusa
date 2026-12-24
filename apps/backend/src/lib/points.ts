import { isGift, isGiftCard } from "./gift";
import { randomBytes } from "crypto";
import type { MedusaContainer } from "@medusajs/framework/types";
import { ContainerRegistrationKeys, Modules, PromotionActions } from "@medusajs/framework/utils";
import { createPromotionsWorkflow, deletePromotionsWorkflow, transferCartCustomerWorkflow, updateCartPromotionsWorkflow } from "@medusajs/medusa/core-flows";
import { INTEGRATIONS } from "../modules/integrations";
import type IntegrationsService from "../modules/integrations/service";
import { extras, isDuplicate } from "./extras";
import { invalid } from "./fields";
import { integration } from "./integrations";
import { MIN_RULE } from "./shop-offers";
import { deliveredOn, isTest, listOrders } from "./shop-orders";

/* One point is worth one rupee. At checkout the points become a private discount code for that customer, so prices, GST and refunds work like with any other code. */
export const PREFIX = "PTS-", WAIT = 7;
const DAY = 86_400_000;
export type Rules = { rate: number; min: number; share: number };
/** How points work now, or null when they are switched off. */
export async function pointRules(): Promise<Rules | null> { const v = await integration("points"); return v && { rate: Number(v.rate), min: Number(v.min), share: Number(v.share) }; }
/** Changes for one customer run one after another, so two clicks cannot use the same points twice. */
export const alone = <T>(c: MedusaContainer, customer_id: string, f: () => Promise<T>): Promise<T> => c.resolve(Modules.LOCKING).execute(`points-${customer_id}`, f, { timeout: 20 });
export async function balance(c: MedusaContainer, customer_id: string) { return (await extras(c).listPointsEntries({ customer_id, state: "done" }, { take: 10_000, select: ["points"] })).reduce((s, e) => s + e.points, 0); }
export const history = async (c: MedusaContainer, customer_id: string, take = 50) => (await extras(c).listPointsEntries({ customer_id, state: "done" }, { take, order: { created_at: "DESC" } })).map((e) => ({ id: e.id, kind: e.kind, points: e.points, order_number: e.order_number, note: e.note, created_at: e.created_at }));

const FIELDS = ["id", "display_id", "customer_id", "customer.has_account", "status", "created_at", "payment_status", "fulfillment_status", "fulfillments.delivered_at", "fulfillments.canceled_at", "item_total", "items.total", "items.variant_id", "items.metadata", "payment_collections.payments.provider_id", "payment_collections.payments.refunds.amount"];
/** Paid for the products, after discounts and refunds and without delivery. */
const worth = (o: any, rate: number) => { const sum = (l: any[], f: (x: any) => unknown) => l.reduce((s, x) => s + Number(f(x) ?? 0), 0), back = sum((o.payment_collections ?? []).flatMap((p: any) => p.payments ?? []).flatMap((p: any) => p.refunds ?? []), (r) => r.amount); return Math.max(0, Math.floor(((Number(o.item_total) - sum((o.items ?? []).filter(isGiftCard), (i) => i.total) - back) * rate) / 100 + 1e-6)); };
/** Orders that can still bring points: paid, by an account, and placed since the shop switched points on. */
async function waiting(c: MedusaContainer, filters: object = {}) {
  const [row] = await c.resolve<IntegrationsService>(INTEGRATIONS).listIntegrations({ key: "points" }, { take: 1 }); if (!row) return [];
  const { rows } = await listOrders(c, FIELDS, { ...filters, created_at: { $gte: new Date(Math.max(+new Date(row.created_at), Date.now() - 120 * DAY)) } }, 5000), good = rows.filter((o) => o.customer?.has_account && o.status !== "canceled" && !isTest(o) && ["captured", "partially_refunded"].includes(o.payment_status));
  const had = new Set(good.length ? (await extras(c).listPointsEntries({ kind: "earn", order_id: good.map((o) => o.id) }, { take: good.length, select: ["order_id"] })).map((e) => e.order_id) : []);
  return good.filter((o) => !had.has(o.id));
}
/** Points a customer will get once their orders have arrived and the return time is over. */
export async function coming(c: MedusaContainer, customer_id: string, r: Rules) { return (await waiting(c, { customer_id })).reduce((s, o) => s + worth(o, r.rate), 0); }
/** Adds the points of every order whose return time is over. An open return request holds them back. */
export async function award(c: MedusaContainer) {
  const r = await pointRules(); if (!r) return 0;
  const s = extras(c), due = (await waiting(c)).filter((o) => { const at = deliveredOn(o); return at && at < Date.now() - WAIT * DAY; }); let n = 0;
  const open = new Set(due.length ? (await s.listReturnRequests({ order_id: due.map((o) => o.id), status: ["new", "approved"] } as never, { take: due.length })).map((x) => x.order_id) : []);
  for (const o of due) { const points = worth(o, r.rate); if (!points || open.has(o.id)) continue; try { await s.createPointsEntries({ customer_id: o.customer_id, kind: "earn", points, key: `earn:${o.id}`, order_id: o.id, order_number: String(o.display_id) }); n++; } catch (e) { if (!isDuplicate(e)) throw e; } }
  return n;
}

async function cartOf(c: MedusaContainer, id: string): Promise<any> {
  const { data: [x] } = await c.resolve(ContainerRegistrationKeys.QUERY).graph({ entity: "cart", fields: ["id", "customer_id", "customer.has_account", "completed_at", "items.unit_price", "items.quantity", "items.variant_id", "items.metadata", "items.adjustments.code", "items.adjustments.amount", "promotions.code", "promotions.is_automatic"], filters: { id } });
  if (!x || x.completed_at) throw invalid("This cart is no longer open. Reload the page.");
  return x;
}
/** Takes back points that were chosen but not used in an order. Nothing was deducted yet, so only the code has to go. */
async function release(c: MedusaContainer, customer_id: string, cart_id?: string) {
  const s = extras(c), held = await s.listPointsEntries({ customer_id, state: "held" }, { take: 20 });
  if (cart_id) {
    // Also codes that were cleaned up while this cart was left open.
    const x = await cartOf(c, cart_id), codes = [...new Set([...held.map((h) => h.code!), ...(x.promotions ?? []).map((p: any) => p?.code), ...x.items.flatMap((i: any) => i.adjustments ?? []).map((a: any) => a?.code)])].filter((k) => k?.startsWith(PREFIX)) as string[];
    if (codes.length) await updateCartPromotionsWorkflow(c).run({ input: { cart_id, promo_codes: codes, action: PromotionActions.REMOVE } });
  }
  for (const h of held) {
    if (await finish(c, h)) continue;
    await s.updatePointsEntries({ id: h.id, state: "released" });
    if (h.promotion_id) await deletePromotionsWorkflow(c).run({ input: { ids: [h.promotion_id] } });
  }
}
export async function drop(c: MedusaContainer, customer_id: string, cart_id: string) { const x = await cartOf(c, cart_id); if (x.customer_id !== customer_id) throw invalid("This cart belongs to someone else. Reload the page."); await release(c, customer_id, cart_id); }
/** Puts as many points as allowed on a cart. */
export async function use(c: MedusaContainer, customer_id: string, cart_id: string) {
  const r = await pointRules(); if (!r) throw invalid("Reward points are not available right now.");
  const s = extras(c), cart = await cartOf(c, cart_id);
  if (cart.customer_id !== customer_id) {
    if (cart.customer?.has_account) throw invalid("This cart belongs to someone else. Reload the page.");
    await transferCartCustomerWorkflow(c).run({ input: { id: cart_id, customer_id } });
  }
  if ((cart.promotions ?? []).some((p: any) => p && !p.is_automatic && !p.code.startsWith(PREFIX))) throw invalid("Points cannot be used together with a code. Remove the code first.");
  await release(c, customer_id, cart_id);
  const total = (cart.items as any[]).filter((i) => !isGift(i) && !isGiftCard(i)).reduce((n, i) => n + Number(i.unit_price) * Number(i.quantity), 0), points = Math.floor(Math.min(await balance(c, customer_id), (total * r.share) / 100 + 1e-6));
  if (points < r.min) throw invalid(`You can use points from ${r.min} points, and for up to ${r.share}% of an order.`);
  const code = `${PREFIX}${randomBytes(6).toString("hex").toUpperCase()}`, least = Math.floor((points * 10_000) / r.share) / 100;
  const { result: [promo] } = await createPromotionsWorkflow(c).run({ input: { promotionsData: [{
    code, type: "standard", status: "active", is_tax_inclusive: true, is_automatic: false, limit: 1, application_method: { type: "fixed", target_type: "items", allocation: "across", value: points, currency_code: "inr", target_rules: [] },
    // Only for this customer, and only while the cart is big enough for this many points.
    rules: [{ attribute: "customer.id", operator: "eq", values: [customer_id] }, { attribute: MIN_RULE, operator: "gte", values: [String(least)] }],
  }] as never } });
  await s.createPointsEntries({ customer_id, kind: "use", state: "held", points: -points, key: `use:${code}`, code, promotion_id: promo.id });
  await updateCartPromotionsWorkflow(c).run({ input: { cart_id, promo_codes: [code], action: PromotionActions.ADD } });
  if (!(await cartOf(c, cart_id)).promotions?.some((p: any) => p?.code === code)) { await release(c, customer_id, cart_id); throw invalid("Your points could not be used on this cart."); }
  return { code, points };
}
/** Deducts held points when their code was used in an order. */
async function finish(c: MedusaContainer, h: { id: string; promotion_id: string | null }) {
  if (!h.promotion_id) return false;
  const query = c.resolve(ContainerRegistrationKeys.QUERY), { data: [l] } = await query.graph({ entity: "order_promotion", fields: ["order_id"], filters: { promotion_id: h.promotion_id } as never }) as { data: any[] }; if (!l) return false;
  const { data: [o] } = await query.graph({ entity: "order", fields: ["id", "display_id", "status"], filters: { id: l.order_id } });
  await extras(c).updatePointsEntries({ id: h.id, state: "done", order_id: l.order_id, order_number: o ? String(o.display_id) : null });
  if (o?.status === "canceled") await giveBack(c, l.order_id);
  return true;
}
export async function settle(c: MedusaContainer) { for (const h of await extras(c).listPointsEntries({ state: "held" }, { take: 1000, order: { created_at: "DESC" } })) await finish(c, h); }
/** Clears points that were chosen in a cart and then left there for a month. */
export async function tidy(c: MedusaContainer) { const old = await extras(c).listPointsEntries({ state: "held", created_at: { $lt: new Date(Date.now() - 30 * DAY) } } as never, { take: 200 }); for (const id of new Set(old.map((h) => h.customer_id))) await alone(c, id, () => release(c, id)); }
/** A cancelled order returns the points that were used on it. */
export async function giveBack(c: MedusaContainer, order_id: string) {
  const s = extras(c), [u] = await s.listPointsEntries({ order_id, kind: "use", state: "done" }, { take: 1 }); if (!u) return;
  await s.createPointsEntries({ customer_id: u.customer_id, kind: "back", points: -u.points, key: `back:${order_id}`, order_id, order_number: u.order_number }).catch((e) => { if (!isDuplicate(e)) throw e; });
}
/** Runs just before an order is made. The points must still be there and belong to this customer. */
export async function check(c: MedusaContainer, cart_id: string) {
  const { data: [x] } = await c.resolve(ContainerRegistrationKeys.QUERY).graph({ entity: "cart", fields: ["id", "customer_id", "completed_at", "items.adjustments.code"], filters: { id: cart_id } }) as { data: any[] };
  const codes = [...new Set((x?.completed_at ? [] : x?.items ?? []).flatMap((i: any) => i.adjustments ?? []).map((a: any) => String(a?.code ?? "")).filter((k: string) => k.startsWith(PREFIX)))] as string[];
  if (!codes.length) return;
  const [h] = await extras(c).listPointsEntries({ code: codes[0], state: "held" }, { take: 1 });
  if (codes.length > 1 || !h || h.customer_id !== x.customer_id || (await balance(c, h.customer_id)) < -h.points) throw invalid("These reward points are no longer available. Remove them from your cart and try again.");
}
