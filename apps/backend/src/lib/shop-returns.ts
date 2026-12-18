import type { MedusaContainer } from "@medusajs/framework/types";
import { Modules } from "@medusajs/framework/utils";
import { getOrderDetailWorkflow } from "@medusajs/medusa/core-flows";
import { isTest } from "./shop-orders";

export type Item = { id: string; name: string; option: string; qty: number };
/** Product photos of the returned order lines. */
export async function photosOf(c: MedusaContainer, items: Item[]) {
  if (!items.length) return new Map<string, string | null>();
  return new Map((await c.resolve(Modules.ORDER).listOrderLineItems({ id: [...new Set(items.map((i) => i.id))] }, { select: ["id", "thumbnail"], take: 1000 })).map((l) => [l.id, l.thumbnail ?? null]));
}
/** The parts of an order needed to decide on a return. Null when the order can no longer be read. */
export async function orderOf(c: MedusaContainer, order_id: string, items: Item[]) {
  const { result } = await getOrderDetailWorkflow(c).run({ input: { order_id, fields: ["id", "display_id", "created_at", "status", "total", "payment_status", "fulfillment_status", "items.*", "fulfillments.delivered_at", "fulfillments.canceled_at", "shipping_address.*", "payment_collections.payments.*", "payment_collections.payments.refunds.*"] } }).catch(() => ({ result: null }));
  const o = result as any;
  if (!o) return null;
  const pays = ((o.payment_collections ?? []) as any[]).flatMap((x) => x.payments ?? []), sum = (l: unknown[]) => l.reduce<number>((s, n) => s + Number(n ?? 0), 0), round = (n: number) => Math.round(n * 100) / 100;
  // What was really paid for the returned pieces: after any discount, with GST, without delivery.
  const worth = (i: Item) => { const l = o.items.find((x: any) => x.id === i.id); return l && Number(l.quantity) ? (Number(l.total) / Number(l.quantity)) * i.qty : 0; };
  return {
    created_at: o.created_at, total: Number(o.total), test: isTest(o), canceled: o.status === "canceled", phone: (o.shipping_address?.phone ?? "") as string, city: [o.shipping_address?.city, o.shipping_address?.postal_code].filter(Boolean).join(" "),
    delivered: ((o.fulfillments ?? []) as any[]).filter((f) => !f.canceled_at && f.delivered_at).map((f) => new Date(f.delivered_at).toISOString()).sort().at(-1) ?? null,
    paid: round(sum(pays.filter((p) => p.captured_at).map((p) => p.amount))), refunded: round(sum(pays.flatMap((p) => p.refunds ?? []).map((r: any) => r.amount))), worth: round(sum(items.map(worth))), prices: Object.fromEntries(items.map((i) => [i.id, round(worth(i))])) as Record<string, number>,
  };
}
