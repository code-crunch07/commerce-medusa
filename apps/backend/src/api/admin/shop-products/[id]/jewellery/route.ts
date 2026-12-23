import type { AuthenticatedMedusaRequest, MedusaResponse } from "@medusajs/framework/http";
import { ContainerRegistrationKeys, MedusaError } from "@medusajs/framework/utils";
import { z } from "@medusajs/framework/zod";
import { updateProductsWorkflow } from "@medusajs/medusa/core-flows";
import { read, words } from "../../../../../lib/fields";

const Body = z.object({ metal: words("the metal", 80), purity: words("the purity", 40), weight: words("the weight", 40), stone: words("the stones", 80), stone_weight: words("the stone weight", 60), certificate: words("the hallmark or certificate", 120) });
async function load(req: AuthenticatedMedusaRequest) {
  const { data: [p] } = await req.scope.resolve(ContainerRegistrationKeys.QUERY).graph({ entity: "product", fields: ["id", "metadata"], filters: { id: req.params.id } });
  if (!p) throw new MedusaError(MedusaError.Types.NOT_FOUND, "This product no longer exists.");
  return p;
}
/** Metal, purity and stones of a piece. The website uses them for product details and filters. */
export async function GET(req: AuthenticatedMedusaRequest, res: MedusaResponse) { res.json({ jewellery: (await load(req)).metadata?.jewellery ?? {} }); }
export async function POST(req: AuthenticatedMedusaRequest, res: MedusaResponse) {
  const jewellery = read(Body, req.body), p = await load(req);
  await updateProductsWorkflow(req.scope).run({ input: { products: [{ id: p.id, metadata: { ...(p.metadata ?? {}), jewellery } }] } });
  res.json({ jewellery });
}
