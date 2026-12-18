import type { MedusaContainer } from "@medusajs/framework/types";
import { isTest, listOrders } from "./shop-orders";

const FIELDS = ["id", "display_id", "customer_id", "status", "created_at", "total", "fulfillment_status", "payment_collections.payments.provider_id", "shipping_address.first_name", "shipping_address.last_name", "shipping_address.phone", "shipping_address.city", "items.product_id", "items.product_title", "items.thumbnail", "items.quantity"];
/** Orders of these customers, newest first, grouped by customer. */
export async function ordersOf(c: MedusaContainer, ids: string[]) {
  const by = new Map<string, any[]>(ids.map((id) => [id, []]));
  if (ids.length) for (const o of (await listOrders(c, FIELDS, { customer_id: ids }, 1000)).rows) by.get(o.customer_id)?.push(o);
  return by;
}
/** Test and cancelled orders do not count as bought. */
export function summary(c: any, orders: any[]) {
  const real = orders.filter((o) => !isTest(o) && o.status !== "canceled"), a = orders.find((o) => o.shipping_address)?.shipping_address;
  return {
    id: c.id, name: [c.first_name, c.last_name].filter(Boolean).join(" ") || [a?.first_name, a?.last_name].filter(Boolean).join(" "), email: c.email, phone: c.phone || a?.phone || "", city: a?.city ?? "", company: c.company_name || c.metadata?.business_name || "", gstin: c.metadata?.gstin ?? "",
    account: !!c.has_account, since: c.created_at, orders: real.length, spent: real.reduce((s, o) => s + Number(o.total), 0), tests: orders.filter(isTest).length, last: real[0]?.created_at ?? null,
  };
}
