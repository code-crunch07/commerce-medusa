import type { AuthenticatedMedusaRequest, MedusaResponse } from "@medusajs/framework/http";
import { invalid } from "../../../../lib/fields";
import { ADDABLE, homepage, readSection } from "../../../../lib/homepage";

/** Saves a whole section, or only shows or hides it when the body is just { visible }. */
export async function POST(req: AuthenticatedMedusaRequest, res: MedusaResponse) {
  const service = homepage(req.scope), id = req.params.id, body = (req.body ?? {}) as Record<string, unknown>, old = await service.retrieveHomeSection(id);
  const only = Object.keys(body).length === 1 && typeof body.visible === "boolean";
  const data = { ...(only ? {} : await readSection(req.scope, old.type, body)), ...(typeof body.visible === "boolean" ? { visible: body.visible } : {}) };
  res.json({ section: await service.updateHomeSections({ id, ...data }) });
}

export async function DELETE(req: AuthenticatedMedusaRequest, res: MedusaResponse) {
  const service = homepage(req.scope), old = await service.retrieveHomeSection(req.params.id);
  if (!ADDABLE.includes(old.type)) throw invalid("This section is part of the website. Hide it instead.");
  await service.softDeleteHomeSections(old.id);
  res.json({ id: old.id, deleted: true });
}
