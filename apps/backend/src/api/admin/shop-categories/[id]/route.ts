import type { AuthenticatedMedusaRequest, MedusaResponse } from "@medusajs/framework/http";
import { z } from "@medusajs/framework/zod";
import { deleteProductCategoriesWorkflow, updateProductCategoriesWorkflow } from "@medusajs/medusa/core-flows";
import { invalid, read } from "../../../../lib/fields";
import { ABOUT, category, NAME, renameType, unused } from "../../../../lib/shop-categories";

export async function GET(req: AuthenticatedMedusaRequest, res: MedusaResponse) {
  const { it, main, parent } = await category(req.scope, req.params.id);
  res.json({ category: it, types: main?.types ?? null, parent: parent && { id: parent.id, name: parent.name, handle: parent.handle, visible: parent.visible } });
}
const BODY = z.object({ name: NAME.optional(), about: z.string().optional().transform((s) => (s === undefined ? undefined : read(ABOUT, s))), visible: z.boolean().optional(), move: z.union([z.literal(-1), z.literal(1)]).optional() });
/** Changes the name, description or visibility, or moves it one place up or down. Its web address stays the same. */
export async function POST(req: AuthenticatedMedusaRequest, res: MedusaResponse) {
  const b = read(BODY, req.body), { it, parent, list } = await category(req.scope, req.params.id), among = parent ? parent.types : list, at = among.findIndex((x) => x.id === it.id);
  if (b.name) unused(b.name, among, it.id);
  if (b.visible === false && !parent && !list.some((m) => m.visible && m.id !== it.id)) throw invalid("Keep at least one main category on the website.");
  const to = b.move ? at + b.move : -1;
  if (b.move && (to < 0 || to >= among.length)) throw invalid("It cannot move further.");
  await updateProductCategoriesWorkflow(req.scope).run({ input: { selector: { id: it.id }, update: { ...(b.name ? { name: b.name } : {}), ...(b.about !== undefined ? { description: b.about } : {}), ...(b.visible !== undefined ? { is_active: b.visible, is_internal: false } : {}), ...(b.move ? { rank: to } : {}) } } });
  if (b.name && b.name !== it.name && parent) await renameType(req.scope, parent.handle, it.name, b.name);
  res.json({ id: it.id });
}
export async function DELETE(req: AuthenticatedMedusaRequest, res: MedusaResponse) {
  const { it, main } = await category(req.scope, req.params.id);
  if (main && (main.types.length || main.products)) throw invalid(`${it.name} still has ${main.products ? "products" : "product types"} in it. Move or remove them first, or hide the category.`);
  await deleteProductCategoriesWorkflow(req.scope).run({ input: [it.id] });
  res.json({ id: it.id });
}
