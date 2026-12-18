import type { AuthenticatedMedusaRequest, MedusaResponse } from "@medusajs/framework/http";
import { MedusaError } from "@medusajs/framework/utils";
import { offers, results } from "../../../../lib/shop-offers";

export async function GET(req: AuthenticatedMedusaRequest, res: MedusaResponse) {
  const [offer] = await offers(req.scope, { id: req.params.id });
  if (!offer) throw new MedusaError(MedusaError.Types.NOT_FOUND, "This offer no longer exists.");
  res.json({ offer, results: await results(req.scope, offer.id) });
}
