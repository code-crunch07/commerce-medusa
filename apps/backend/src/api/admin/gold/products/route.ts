import type { AuthenticatedMedusaRequest, MedusaResponse } from "@medusajs/framework/http";
import { z } from "@medusajs/framework/zod";
import { read } from "../../../../lib/fields";
import { setGoldProductsWorkflow } from "../../../../workflows/gold-rate";

const BODY = z.object({ ids: z.array(z.string().max(100)).min(1, "Choose at least one product.").max(100), on: z.boolean() });
/** Many products at once: they keep the price they have, and from now on its gold part follows the rate. */
export async function POST(req: AuthenticatedMedusaRequest, res: MedusaResponse) {
  const { ids, on } = read(BODY, req.body), { result } = await setGoldProductsWorkflow(req.scope).run({ input: { changes: [...new Set(ids)].map((id) => ({ id, gold: on ? { way: "keep" as const, making_gram: 0, making_percent: 0, stones: 0 } : null })) } });
  res.json(result);
}
