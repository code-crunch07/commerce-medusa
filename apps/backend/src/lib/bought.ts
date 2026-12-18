import type { MedusaContainer } from "@medusajs/framework/types";
import { getOrdersListWorkflow } from "@medusajs/medusa/core-flows";

/** The products in a customer's delivered orders, by product id. */
export async function bought(c: MedusaContainer, customer_id: string) {
  const { result } = await getOrdersListWorkflow(c).run({ input: { fields: ["id", "status", "fulfillment_status", "items.product_id", "items.product_title"], variables: { filters: { customer_id, is_draft_order: false }, skip: 0, take: 200, order: { created_at: "DESC" } } } });
  const m = new Map<string, { id: string; title: string }>();
  for (const o of (Array.isArray(result) ? result : result.rows) as any[]) if (o.status !== "canceled" && ["delivered", "partially_delivered"].includes(o.fulfillment_status)) for (const i of o.items ?? []) if (i.product_id && !m.has(i.product_id)) m.set(i.product_id, { id: o.id, title: i.product_title });
  return m;
}
