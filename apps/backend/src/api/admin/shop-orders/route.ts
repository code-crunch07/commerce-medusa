import type { AuthenticatedMedusaRequest, MedusaResponse } from "@medusajs/framework/http";
import { giftPaid } from "../../../lib/invoice";
import { isTest, listOrders, toShip, stateOf } from "../../../lib/shop-orders";

const LIMIT = 20, MAX = 1000;
const LIGHT = ["id", "status", "fulfillment_status", "payment_collections.payments.provider_id"];
const FULL = [...LIGHT, "credit_lines.*", "display_id", "created_at", "total", "email", "payment_status", "shipping_address.first_name", "shipping_address.last_name", "shipping_address.city", "items.id", "items.product_title", "items.thumbnail", "items.quantity"];
/** Where an order is cannot be asked of the database, so these lists are worked out from the newest 1000 orders. */
const PICK: Record<string, (o: any) => boolean> = {
  to_ship: (o) => !isTest(o) && toShip(o),
  shipped: (o) => o.status !== "canceled" && ["shipped", "partially_delivered"].includes(o.fulfillment_status),
  delivered: (o) => o.status !== "canceled" && o.fulfillment_status === "delivered",
};
export async function GET(req: AuthenticatedMedusaRequest, res: MedusaResponse) {
  const { status = "", q = "", offset = "0" } = req.query as Record<string, string>, skip = Math.max(0, Math.floor(Number(offset)) || 0);
  const term = String(q).trim().replace(/^#/, "").slice(0, 100), find = term ? { q: term } : {};
  let rows: any[], count: number;
  if (Object.keys(PICK).includes(status)) {
    const ids = (await listOrders(req.scope, LIGHT, find, MAX)).rows.filter(PICK[status]).map((o) => o.id), page = ids.slice(skip, skip + LIMIT);
    count = ids.length; rows = page.length ? (await listOrders(req.scope, FULL, { id: page }, LIMIT)).rows : [];
  } else ({ rows, count } = await listOrders(req.scope, FULL, { ...find, ...(status === "canceled" ? { status } : {}) }, LIMIT, skip));
  res.json({
    count, offset: skip, limit: LIMIT,
    orders: rows.map((o) => ({
      id: o.id, number: o.display_id, created_at: o.created_at, total: Number(o.total), test: isTest(o), payment: giftPaid(o) ? "captured" : o.payment_status, state: stateOf(o),
      customer: [o.shipping_address?.first_name, o.shipping_address?.last_name].filter(Boolean).join(" ") || o.email, city: o.shipping_address?.city ?? "",
      items: (o.items ?? []).map((i: any) => ({ id: i.id, title: i.product_title, thumbnail: i.thumbnail, quantity: Number(i.quantity) })),
    })),
  });
}
