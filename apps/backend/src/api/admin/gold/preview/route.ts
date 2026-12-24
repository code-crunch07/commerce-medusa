import type { AuthenticatedMedusaRequest, MedusaResponse } from "@medusajs/framework/http";
import { z } from "@medusajs/framework/zod";
import { read } from "../../../../lib/fields";
import { onlyJewellery, planRates, RATES, savedRates } from "../../../../lib/gold";

/** What the prices would be at these rates. Nothing is saved. */
export async function POST(req: AuthenticatedMedusaRequest, res: MedusaResponse) {
  await onlyJewellery(req.scope);
  const { rates } = read(z.object({ rates: RATES }), req.body), { items, updates } = await planRates(req.scope, rates, (await savedRates(req.scope))?.rates ?? rates);
  res.json({ items, options: updates.length });
}
