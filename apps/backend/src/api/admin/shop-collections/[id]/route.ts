import type { AuthenticatedMedusaRequest, MedusaResponse } from "@medusajs/framework/http";
import { z } from "@medusajs/framework/zod";
import { deleteCollectionsWorkflow, updateCollectionsWorkflow } from "@medusajs/medusa/core-flows";
import { read } from "../../../../lib/fields";
import { ABOUT, NAME, unused } from "../../../../lib/shop-categories";
import { collection, collections } from "../../../../lib/shop-collections";

export async function GET(req: AuthenticatedMedusaRequest, res: MedusaResponse) { const { metadata: _, ...x } = await collection(req.scope, req.params.id); res.json({ collection: x }); }
const BODY = z.object({ name: NAME.optional(), about: z.string().optional().transform((s) => (s === undefined ? undefined : read(ABOUT, s))), visible: z.boolean().optional() });
/** Changes the name, description or visibility. Its web address stays the same. */
export async function POST(req: AuthenticatedMedusaRequest, res: MedusaResponse) {
  const b = read(BODY, req.body), x = await collection(req.scope, req.params.id);
  if (b.name) unused(b.name, await collections(req.scope), x.id);
  await updateCollectionsWorkflow(req.scope).run({ input: { selector: { id: x.id }, update: { ...(b.name ? { title: b.name } : {}), metadata: { ...x.metadata, ...(b.about !== undefined ? { about: b.about } : {}), ...(b.visible !== undefined ? { hidden: !b.visible } : {}) } } } });
  res.json({ id: x.id });
}
/** The products themselves stay. */
export async function DELETE(req: AuthenticatedMedusaRequest, res: MedusaResponse) { const x = await collection(req.scope, req.params.id); await deleteCollectionsWorkflow(req.scope).run({ input: { ids: [x.id] } }); res.json({ id: x.id }); }
