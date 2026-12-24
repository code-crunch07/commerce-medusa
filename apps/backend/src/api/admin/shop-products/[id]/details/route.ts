import type { AuthenticatedMedusaRequest, MedusaResponse } from "@medusajs/framework/http";
import { ContainerRegistrationKeys, MedusaError } from "@medusajs/framework/utils";
import { z } from "@medusajs/framework/zod";
import { updateProductsWorkflow } from "@medusajs/medusa/core-flows";
import { invalid, read, text, words } from "../../../../../lib/fields";
import { goldOf } from "../../../../../lib/gold";
import { getShop } from "../../../../../lib/menus";
import { setGoldProductsWorkflow } from "../../../../../workflows/gold-rate";

/** A size chart has headings on the first line, then one line for each size, with commas between the columns. */
const chart = text("the size chart", 1500).superRefine((s, c) => {
  const rows = s.split("\n").filter(Boolean).map((l) => l.split(",").length);
  if (s && (rows.length < 2 || rows[0] < 2 || rows.some((n) => n !== rows[0]))) c.addIssue({ code: "custom", message: "In the size chart, start with a line of headings, then one line for each size. Every line needs the same number of commas." });
});
const BODY = {
  jewellery: z.object({ metal: words("the metal", 80), purity: words("the purity", 40), weight: words("the weight", 40), stone: words("the stones", 80), stone_weight: words("the stone weight", 60), certificate: words("the hallmark or certificate", 120) }),
  fashion: z.object({ fabric: words("the fabric", 80), fit: words("the fit", 40), pattern: words("the pattern", 40), sleeves: words("the sleeves", 40), length: words("the length", 60), care: words("the care", 120), origin: words("the country of origin", 60), size_chart: chart }),
};
async function load(req: AuthenticatedMedusaRequest) {
  const { type } = await getShop(req.scope), { data: [p] } = await req.scope.resolve(ContainerRegistrationKeys.QUERY).graph({ entity: "product", fields: ["id", "metadata"], filters: { id: req.params.id } });
  if (!p) throw new MedusaError(MedusaError.Types.NOT_FOUND, "This product no longer exists.");
  return { type, p };
}
/** What a piece is made of, for jewellery and clothes. The website uses it for product details and filters. */
export async function GET(req: AuthenticatedMedusaRequest, res: MedusaResponse) { const { type, p } = await load(req); res.json({ type, details: p.metadata?.[type] ?? {} }); }
export async function POST(req: AuthenticatedMedusaRequest, res: MedusaResponse) {
  const { type, p } = await load(req);
  if (type === "electronics") throw invalid("This shop has no such details. Choose what the shop sells under Contact and offer.");
  const details = read(BODY[type] as typeof BODY.fashion, req.body);
  // The price of a piece that follows the gold rate depends on its weight and purity.
  if (type === "jewellery" && goldOf(p)) await setGoldProductsWorkflow(req.scope).run({ input: { changes: [{ id: p.id, gold: goldOf(p), jewellery: details }] } });
  else await updateProductsWorkflow(req.scope).run({ input: { products: [{ id: p.id, metadata: { ...(p.metadata ?? {}), [type]: details } }] } });
  res.json({ type, details });
}
