import type { AuthenticatedMedusaRequest, MedusaResponse } from "@medusajs/framework/http";
import { MedusaError } from "@medusajs/framework/utils";
import { campaigns } from "../../../../lib/shop-campaigns";
import { results } from "../../../../lib/shop-offers";

export async function GET(req: AuthenticatedMedusaRequest, res: MedusaResponse) {
  const [campaign] = await campaigns(req.scope, { id: req.params.id });
  // The hidden dates of a single code: the page explains itself with Medusa's own boxes.
  if (!campaign) { if (/^procamp_/.test(req.params.id)) return void res.json({ campaign: null, results: null }); throw new MedusaError(MedusaError.Types.NOT_FOUND, "This campaign no longer exists."); }
  const ids = campaign.codes.map((o: any) => o.id as string);
  res.json({ campaign, results: ids.length ? await results(req.scope, ids) : { orders: 0, sales: 0, given: 0, tests: 0 } });
}
