import type { AuthenticatedMedusaRequest, MedusaResponse } from "@medusajs/framework/http";
import { ContainerRegistrationKeys, MedusaError } from "@medusajs/framework/utils";
import { z } from "@medusajs/framework/zod";
import { updateProductsWorkflow } from "@medusajs/medusa/core-flows";
import { hasPhoto, invalid, read } from "../../../../../lib/fields";
import { available, rupeePrice, stockIds, stockLeft, TOGETHER, togetherOf, VARIANT } from "../../../../../lib/shop-products";

const load = async (req: AuthenticatedMedusaRequest) => {
  const query = req.scope.resolve(ContainerRegistrationKeys.QUERY), { data } = await query.graph({ entity: "product", fields: ["id", "metadata", "tags.value", "categories.id", "categories.parent_category_id"], filters: { id: req.params.id } });
  if (!data[0]) throw new MedusaError(MedusaError.Types.NOT_FOUND, "No such product.");
  return { query, p: data[0] as any };
};
const mainOf = (p: any) => (p.categories ?? []).find((c: any) => c && !c.parent_category_id)?.id;
/** The products picked to go with this one, and a few to choose from. */
const send = async (req: AuthenticatedMedusaRequest, res: MedusaResponse) => {
  const { query, p } = await load(req), ids = togetherOf(p), tags = new Set((p.tags ?? []).map((t: any) => t.value));
  const [{ data }, { data: all }] = await Promise.all([
    ids.length ? query.graph({ entity: "product", fields: ["id", "title", "thumbnail", "status", ...VARIANT.map((f) => `variants.${f}`)], filters: { id: ids } }) : { data: [] as any[] },
    tags.size && ids.length < TOGETHER ? query.graph({ entity: "product", fields: ["id", "title", "thumbnail", "status", "external_id", "metadata", "tags.value", "categories.id", "categories.parent_category_id"], filters: { status: "published" } }) : { data: [] as any[] },
  ]);
  const left = await stockLeft(req.scope, stockIds((data as any[]).flatMap((x) => x.variants))), at = new Map((data as any[]).map((x) => [x.id, x])), rank = (x: any) => Number(x.metadata?.best_seller_rank) || 99, seen = new Set();
  res.json({
    max: TOGETHER,
    // A deleted product simply drops out.
    products: ids.flatMap((id) => { const x = at.get(id); if (!x) return []; const sold = !x.variants.some((v: any) => rupeePrice(v) && available(v, left) !== 0), prices = x.variants.map((v: any) => Number(rupeePrice(v)?.amount)).filter((n: number) => n > 0); return [{ id, title: x.title, thumbnail: x.thumbnail, low: prices.length ? Math.min(...prices) : null, problem: x.status !== "published" ? "Hidden, so not shown" : sold ? "Sold out, so not shown" : "" }]; }),
    // One from each other category made for the same devices.
    suggested: (all as any[]).filter((x) => x.id !== p.id && !ids.includes(x.id) && hasPhoto(x) && mainOf(x) !== mainOf(p) && (x.tags ?? []).some((t: any) => tags.has(t.value))).sort((a, b) => rank(a) - rank(b)).filter((x) => !seen.has(mainOf(x)) && seen.add(mainOf(x))).slice(0, 4).map((x) => ({ id: x.id, title: x.title, thumbnail: x.thumbnail })),
  });
};
export const GET = send;
export async function POST(req: AuthenticatedMedusaRequest, res: MedusaResponse) {
  const { ids } = read(z.object({ ids: z.array(z.string().max(100)).max(TOGETHER, `Pick at most ${TOGETHER} products.`) }), req.body), { query, p } = await load(req), list = [...new Set(ids)];
  if (list.includes(p.id)) throw invalid("Pick other products, not this one.");
  if (list.length && (await query.graph({ entity: "product", fields: ["id"], filters: { id: list } })).data.length !== list.length) throw invalid("One of these products no longer exists. Refresh the page.");
  await updateProductsWorkflow(req.scope).run({ input: { products: [{ id: p.id, metadata: { ...(p.metadata ?? {}), goes_with: list } }] } });
  await send(req, res);
}
