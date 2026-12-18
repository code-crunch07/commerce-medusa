import type { AuthenticatedMedusaRequest, MedusaResponse } from "@medusajs/framework/http";
import { z } from "@medusajs/framework/zod";
import { createProductCategoriesWorkflow } from "@medusajs/medusa/core-flows";
import { invalid, optional, read } from "../../../lib/fields";
import { ABOUT, categories, NAME, SLUG, unused } from "../../../lib/shop-categories";

export async function GET(req: AuthenticatedMedusaRequest, res: MedusaResponse) {
  const { list, loose } = await categories(req.scope);
  res.json({ categories: list, loose: loose.length });
}
const BODY = z.object({ name: NAME, about: ABOUT, parent_id: optional(z.string().max(100)) });
/** Adds a main category, or a product type inside one. */
export async function POST(req: AuthenticatedMedusaRequest, res: MedusaResponse) {
  const b = read(BODY, req.body), { list } = await categories(req.scope), main = b.parent_id ? list.find((m) => m.id === b.parent_id) : null;
  if (b.parent_id && !main) throw invalid("Choose a main category. It may have been deleted.");
  const among = main ? main.types : list, base = SLUG(main ? `${main.handle}-${b.name}` : b.name), used = new Set(list.flatMap((m) => [m.handle, ...m.types.map((t) => t.handle)]));
  unused(b.name, among);
  let handle = base; for (let i = 2; used.has(handle); i++) handle = `${base}-${i}`;
  const { result: [made] } = await createProductCategoriesWorkflow(req.scope).run({ input: { product_categories: [{ name: b.name, description: b.about, handle, is_active: true, is_internal: false, parent_category_id: main?.id ?? null }] } });
  res.json({ id: made.id });
}
