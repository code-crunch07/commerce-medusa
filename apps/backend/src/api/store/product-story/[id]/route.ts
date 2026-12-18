import type { MedusaRequest, MedusaResponse } from "@medusajs/framework/http";
import { extras } from "../../../../lib/extras";

/** The description with pictures for one product, or an empty one. */
export async function GET(req: MedusaRequest, res: MedusaResponse) {
  const [s] = await extras(req.scope).listProductStories({ product_id: req.params.id }, { take: 1 });
  res.json({ body: s?.body ?? "" });
}
