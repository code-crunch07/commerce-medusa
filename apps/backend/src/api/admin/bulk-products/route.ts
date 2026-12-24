import type { AuthenticatedMedusaRequest, MedusaResponse } from "@medusajs/framework/http";
import type { MedusaContainer } from "@medusajs/framework/types";
import { ContainerRegistrationKeys } from "@medusajs/framework/utils";
import { z } from "@medusajs/framework/zod";
import { updateProductsWorkflow, updateProductVariantsWorkflow } from "@medusajs/medusa/core-flows";
import { invalid, read } from "../../../lib/fields";
import { checkTyped } from "../../../lib/gold";
import { amount, inOrder, mrpOf, priceChange, rupeePrice, stockIds, TOGETHER, togetherOf, VARIANT } from "../../../lib/shop-products";
import { setStock } from "../../../lib/shop-stock";

/** Products with what the Bulk edit page can change. Stock is what is on the shelf, or null when it is not counted. */
async function load(c: MedusaContainer, ids?: string[]) {
  const query = c.resolve(ContainerRegistrationKeys.QUERY);
  const { data } = await query.graph({ entity: "product", fields: ["id", "title", "thumbnail", "status", "metadata", "categories.id", "categories.parent_category_id", ...VARIANT.map((f) => `variants.${f}`)], filters: (ids ? { id: ids } : {}) as never });
  const items = stockIds((data as any[]).flatMap((p) => p.variants)), shelf = new Map<string, number>();
  if (items.length) for (const l of (await query.graph({ entity: "inventory_level", fields: ["inventory_item_id", "stocked_quantity"], filters: { inventory_item_id: items } })).data as any[]) shelf.set(l.inventory_item_id, (shelf.get(l.inventory_item_id) ?? 0) + Number(l.stocked_quantity));
  return (data as any[]).map((p) => {
    const cats = (p.categories ?? []).filter(Boolean), main = cats.find((x: any) => !x.parent_category_id), type = main && cats.find((x: any) => x.parent_category_id === main.id);
    return { raw: p, id: p.id as string, title: p.title as string, thumbnail: p.thumbnail as string | null, shown: p.status === "published", category: (type?.id ?? main?.id ?? null) as string | null, together: togetherOf(p),
      variants: inOrder(p.variants ?? []).map((v) => ({ id: v.id as string, option: v.title === "Default" ? "" : (v.title as string), sku: (v.sku ?? "") as string, price: rupeePrice(v) ? Number(rupeePrice(v).amount) : null, mrp: mrpOf(v), stock: v.manage_inventory && !v.allow_backorder ? shelf.get(v.inventory_items?.[0]?.inventory_item_id) ?? 0 : null })) };
  });
}
export async function GET(req: AuthenticatedMedusaRequest, res: MedusaResponse) {
  res.json({ max_together: TOGETHER, products: (await load(req.scope)).map(({ raw: _, ...p }) => p).sort((a, b) => a.title.localeCompare(b.title) || a.id.localeCompare(b.id)) });
}

/** Each change carries the value it replaces, so nobody overwrites a newer price or stock without seeing it. */
const was = <T extends z.ZodTypeAny>(to: T) => z.object({ from: z.any(), to }).optional();
const BODY = z.object({ products: z.array(z.object({
  id: z.string().max(100), shown: was(z.boolean()), category: was(z.string().max(100).nullable()), together: was(z.array(z.string().max(100)).max(TOGETHER, `Pick at most ${TOGETHER} products for Bought together.`)),
  variants: z.array(z.object({ id: z.string().max(100), price: was(amount("the price")), mrp: was(amount("the MRP").nullable()), stock: was(z.number({ message: "Enter the stock as a whole number." }).int("Enter the stock as a whole number.").min(0, "Stock cannot be less than 0.").max(1_000_000, "Check the stock. It is very high.").nullable()) })).max(200).default([]),
})).min(1).max(25) });
export async function POST(req: AuthenticatedMedusaRequest, res: MedusaResponse) {
  const { products } = read(BODY, req.body), ids = products.map((p) => p.id), now = new Map((await load(req.scope, ids)).map((p) => [p.id, p])), query = req.scope.resolve(ContainerRegistrationKeys.QUERY);
  if (new Set(ids).size !== ids.length) throw invalid("A product is in the list twice.");
  const same = (a: unknown, b: unknown) => JSON.stringify(a ?? null) === JSON.stringify(b ?? null), moves = [...new Set(products.flatMap((p) => p.category?.to ?? []))], friends = [...new Set(products.flatMap((p) => p.together?.to ?? []))];
  const [{ data: cats }, { data: found }] = await Promise.all([moves.length ? query.graph({ entity: "product_category", fields: ["id", "parent_category_id"], filters: { id: moves } }) : { data: [] as any[] }, friends.length ? query.graph({ entity: "product", fields: ["id"], filters: { id: friends } }) : { data: [] as any[] }]);
  const place = new Map((cats as any[]).map((x) => [x.id, [x.parent_category_id, x.id].filter(Boolean)])), real = new Set((found as any[]).map((x) => x.id));
  const details: Record<string, unknown>[] = [], prices: ReturnType<typeof priceChange>[] = [], stock: { variant_id: string; quantity: number | null }[] = [];
  // Everything is checked before anything is saved.
  for (const p of products) {
    const old = now.get(p.id); if (!old) throw invalid("One of these products no longer exists. Load the page again.");
    const changed = () => invalid(`${old.title} has changed since you opened this page. Look at it again, then save.`);
    for (const k of ["shown", "category", "together"] as const) if (p[k] && !same(p[k]!.from, old[k])) throw changed();
    if (p.category?.to && !place.has(p.category.to)) throw invalid("That category no longer exists. Choose another one.");
    if (p.together && (p.together.to.includes(p.id) || p.together.to.some((x) => !real.has(x)))) throw invalid(`Check the Bought together products of ${old.title}.`);
    if (p.shown || p.category || p.together) details.push({ id: p.id, ...(p.shown ? { status: p.shown.to ? "published" : "draft" } : {}), ...(p.category ? { category_ids: p.category.to ? place.get(p.category.to) : [] } : {}), ...(p.together ? { metadata: { ...(old.raw.metadata ?? {}), goes_with: [...new Set(p.together.to)] } } : {}) });
    for (const v of p.variants) {
      const o = old.variants.find((x) => x.id === v.id), name = o?.option ? `${old.title} (${o.option})` : old.title; if (!o) throw changed();
      for (const k of ["price", "mrp", "stock"] as const) if (v[k] && !same(v[k]!.from, o[k])) throw changed();
      if (v.price && v.price.to !== o.price) checkTyped(old.raw, old.title);
      if (v.price || v.mrp) {
        const price = v.price ? v.price.to : o.price, mrp = v.mrp ? v.mrp.to : o.mrp;
        if (price === null) throw invalid(`Add a price for ${name}.`);
        if (mrp !== null && mrp < price) throw invalid(`The MRP of ${name} is lower than its price.`);
        prices.push(priceChange(old.raw.variants.find((x: any) => x.id === v.id), price, mrp));
      }
      if (v.stock) stock.push({ variant_id: v.id, quantity: v.stock.to });
    }
  }
  // Stock first: it is the only part with further checks of its own.
  if (stock.length) await setStock(req.scope, stock);
  if (prices.length) await updateProductVariantsWorkflow(req.scope).run({ input: { product_variants: prices as never } });
  if (details.length) await updateProductsWorkflow(req.scope).run({ input: { products: details as never } });
  res.json({ ok: true });
}
