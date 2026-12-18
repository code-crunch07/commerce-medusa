import type { AuthenticatedMedusaRequest, MedusaResponse } from "@medusajs/framework/http";
import { batchLinkProductsToCollectionWorkflow } from "@medusajs/medusa/core-flows";
import { invalid, productInfo, read } from "../../../../../lib/fields";
import { PICK, productsIn } from "../../../../../lib/shop-categories";
import { collection } from "../../../../../lib/shop-collections";

export async function GET(req: AuthenticatedMedusaRequest, res: MedusaResponse) { res.json(await productsIn(req.scope, { collection_id: req.params.id }, req.query)); }
export async function POST(req: AuthenticatedMedusaRequest, res: MedusaResponse) {
  const b = read(PICK, req.body), { id } = await collection(req.scope, req.params.id), add = [...new Set(b.add)];
  if ((await productInfo(req.scope, add)).size !== add.length) throw invalid("One of these products no longer exists. Refresh the page.");
  await batchLinkProductsToCollectionWorkflow(req.scope).run({ input: { id, add, remove: b.remove } });
  res.json({ ok: true });
}
