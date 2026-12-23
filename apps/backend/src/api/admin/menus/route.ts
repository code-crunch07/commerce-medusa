import type { AuthenticatedMedusaRequest, MedusaResponse } from "@medusajs/framework/http";
import { productInfo } from "../../../lib/fields";
import { collections } from "../../../lib/shop-collections";
import { categoryTypes, type Item, menus, SHOP } from "../../../lib/menus";

export async function GET(req: AuthenticatedMedusaRequest, res: MedusaResponse) {
  const [list, categories, groups] = await Promise.all([menus(req.scope).listSiteMenus({}, { take: 20 }), categoryTypes(req.scope), collections(req.scope)]);
  const all = Object.fromEntries(list.map((m) => [m.key, m.settings])), saved = (all.categories as { items?: Item[] } | undefined)?.items ?? [];
  // Deleted categories drop out, and new ones join at the end, as on the website.
  const items = [...saved.filter((i) => categories.some((c) => c.handle === i.handle)), ...categories.filter((c) => !saved.some((i) => i.handle === c.handle)).map((c) => ({ handle: c.handle, label: c.name.slice(0, 24), bar: false, visible: true, type_order: [], hidden_types: [], product_id: null }))];
  const products = await productInfo(req.scope, items.flatMap((i) => i.product_id ?? []));
  res.json({ menus: { ...all, shop: { ...SHOP, ...(all.shop as object | undefined) }, categories: { items } }, categories, collections: groups.filter((x) => x.visible).map((x) => x.handle), products: [...products.values()].map(({ id, title, thumbnail }) => ({ id, title, thumbnail })) });
}
