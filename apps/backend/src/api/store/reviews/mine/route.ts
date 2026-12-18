import type { AuthenticatedMedusaRequest, MedusaResponse } from "@medusajs/framework/http";
import { bought } from "../../../../lib/bought";
import { extras } from "../../../../lib/extras";

/** Tells a signed-in customer whether they can review a product. */
export async function GET(req: AuthenticatedMedusaRequest, res: MedusaResponse) {
  const product_id = String(req.query.product_id ?? ""), customer_id = req.auth_context.actor_id;
  const [mine] = await extras(req.scope).listReviews({ product_id, customer_id }, { take: 1 });
  res.json({ status: mine?.status ?? null, can: !mine && (await bought(req.scope, customer_id)).has(product_id) });
}
