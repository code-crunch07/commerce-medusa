import type { AuthenticatedMedusaRequest, MedusaResponse } from "@medusajs/framework/http";
import { read } from "../../../../lib/fields";
import { salePrices } from "../../../../lib/shop-sales";
import { CUT } from "../route";

/** Shows what a sale would change. Nothing is saved. */
export async function POST(req: AuthenticatedMedusaRequest, res: MedusaResponse) {
  const r = await salePrices(req.scope, read(CUT, req.body));
  res.json({ products: r.products.length, options: r.prices.length, skipped: r.skipped, clash: r.clash, sample: r.products.slice(0, 5) });
}
