import type { AuthenticatedMedusaRequest, MedusaResponse } from "@medusajs/framework/http";
import { ContainerRegistrationKeys, MedusaError } from "@medusajs/framework/utils";
import { ordersOf, summary } from "../../../../lib/shop-customers";
import { isTest } from "../../../../lib/shop-orders";

export async function GET(req: AuthenticatedMedusaRequest, res: MedusaResponse) {
  const { data: [c] } = await req.scope.resolve(ContainerRegistrationKeys.QUERY).graph({ entity: "customer", fields: ["id", "first_name", "last_name", "email", "phone", "company_name", "metadata", "has_account", "created_at"], filters: { id: req.params.id } });
  if (!c) throw new MedusaError(MedusaError.Types.NOT_FOUND, "No such customer.");
  const orders = (await ordersOf(req.scope, [c.id])).get(c.id) ?? [], bought = new Map<string, { id: string; title: string; thumbnail: string | null; quantity: number }>();
  for (const i of orders.filter((o) => !isTest(o) && o.status !== "canceled").flatMap((o) => o.items ?? [])) { if (!i.product_id) continue; const b = bought.get(i.product_id) ?? { id: i.product_id, title: i.product_title, thumbnail: i.thumbnail, quantity: 0 }; b.quantity += Number(i.quantity); bought.set(i.product_id, b); }
  res.json({ customer: summary(c, orders), bought: [...bought.values()].sort((a, b) => b.quantity - a.quantity).slice(0, 5) });
}
