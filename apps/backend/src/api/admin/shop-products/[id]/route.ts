import type { AuthenticatedMedusaRequest, MedusaResponse } from "@medusajs/framework/http";
import { ContainerRegistrationKeys, MedusaError } from "@medusajs/framework/utils";
import { z } from "@medusajs/framework/zod";
import { updateProductVariantsWorkflow } from "@medusajs/medusa/core-flows";
import { invalid, read } from "../../../../lib/fields";
import { lowLevel } from "../../../../lib/low-stock";
import { amount, available, inOrder, mrpOf, priceChange, rupeePrice, stockIds, stockLeft, VARIANT } from "../../../../lib/shop-products";

async function load(req: AuthenticatedMedusaRequest): Promise<any[]> {
  const { data } = await req.scope.resolve(ContainerRegistrationKeys.QUERY).graph({ entity: "product", fields: ["id", ...VARIANT.map((f) => `variants.${f}`)], filters: { id: req.params.id } });
  if (!data[0]) throw new MedusaError(MedusaError.Types.NOT_FOUND, "No such product.");
  return inOrder((data[0] as any).variants);
}
const send = async (req: AuthenticatedMedusaRequest, res: MedusaResponse) => {
  const variants = await load(req), left = await stockLeft(req.scope, stockIds(variants)), low = await lowLevel();
  res.json({ variants: variants.map((v) => ({ id: v.id, title: v.title, sku: v.sku, price: rupeePrice(v) ? Number(rupeePrice(v).amount) : null, mrp: mrpOf(v), stock: available(v, left), low: (available(v, left) ?? Infinity) <= low, stock_item: v.manage_inventory ? v.inventory_items?.[0]?.inventory_item_id ?? null : null })) });
};
export const GET = send;

const BODY = z.object({ variants: z.array(z.object({ id: z.string(), price: amount("the price"), mrp: amount("the MRP").nullable() })).min(1).max(200) });
/** Saves prices and MRPs. Only the options sent are changed. */
export async function POST(req: AuthenticatedMedusaRequest, res: MedusaResponse) {
  const body = read(BODY, req.body), have = new Map((await load(req)).map((v) => [v.id, v]));
  const update = body.variants.map(({ id, price, mrp }) => {
    const v = have.get(id);
    if (!v) throw invalid("This product has changed. Refresh the page and try again.");
    if (mrp !== null && mrp < price) throw invalid(`The MRP cannot be lower than the price${have.size > 1 ? ` (${v.title})` : ""}.`);
    return priceChange(v, price, mrp);
  });
  await updateProductVariantsWorkflow(req.scope).run({ input: { product_variants: update as never } });
  await send(req, res);
}
