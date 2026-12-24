import type { MedusaContainer } from "@medusajs/framework/types";
import { getOrdersListWorkflow } from "@medusajs/medusa/core-flows";

/** Orders paid with Medusa's stand-in payment are tests: no money was taken. */
export const isTest = (o: any) => (o.payment_collections ?? []).flatMap((c: any) => c.payments ?? []).some((p: any) => p.provider_id === "pp_system_default");
/** For lists. An order with only gift cards is complete without a parcel. */
export const stateOf = (o: any): string => (o.status === "canceled" ? "canceled" : o.status === "completed" && o.fulfillment_status === "not_fulfilled" ? "delivered" : o.fulfillment_status);
export const toShip = (o: any) => o.status === "pending" && ["not_fulfilled", "partially_fulfilled", "fulfilled", "partially_shipped"].includes(o.fulfillment_status);
export async function listOrders(c: MedusaContainer, fields: string[], filters: object, take: number, skip = 0): Promise<{ rows: any[]; count: number }> {
  const { result } = await getOrdersListWorkflow(c).run({ input: { fields, variables: { filters: { is_draft_order: false, ...filters }, skip, take, order: { created_at: "DESC" } } } });
  return Array.isArray(result) ? { rows: result, count: result.length } : { rows: result.rows, count: result.metadata?.count ?? result.rows.length };
}
/** When the whole order had arrived, or null while something is still on its way. */
export const deliveredOn = (o: any): number | null => (o.fulfillment_status !== "delivered" ? null : (o.fulfillments ?? []).filter((f: any) => !f.canceled_at && f.delivered_at).map((f: any) => +new Date(f.delivered_at)).sort((a: number, b: number) => b - a)[0] ?? null);
