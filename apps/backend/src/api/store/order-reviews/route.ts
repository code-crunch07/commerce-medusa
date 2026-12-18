import type { MedusaRequest, MedusaResponse } from "@medusajs/framework/http";
import { orderToReview } from "../../../lib/shop-reviews";

/** What can be reviewed with the link from an email. */
export async function POST(req: MedusaRequest, res: MedusaResponse) {
  const { order, key } = req.body as Record<string, unknown>, o = await orderToReview(req.scope, order, key);
  res.json({ number: o.number, first: o.first, products: o.products });
}
