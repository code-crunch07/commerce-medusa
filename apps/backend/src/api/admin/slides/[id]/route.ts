import type { AuthenticatedMedusaRequest, MedusaResponse } from "@medusajs/framework/http";
import { checkVisible, readSlide, slides } from "../../../../lib/slides";

/** Saves a whole slide, or only shows or hides it when the body is just { visible }. */
export async function POST(req: AuthenticatedMedusaRequest, res: MedusaResponse) {
  const service = slides(req.scope), id = req.params.id, body = (req.body ?? {}) as Record<string, unknown>;
  const old = await service.retrieveHomeSlide(id);
  const data = Object.keys(body).length === 1 && typeof body.visible === "boolean" ? { visible: body.visible } : await readSlide(req.scope, body);
  if (data.visible && !old.visible) await checkVisible(req.scope, id);
  res.json({ slide: await service.updateHomeSlides({ id, ...data }) });
}

export async function DELETE(req: AuthenticatedMedusaRequest, res: MedusaResponse) {
  const service = slides(req.scope);
  await service.retrieveHomeSlide(req.params.id);
  await service.softDeleteHomeSlides(req.params.id);
  res.json({ id: req.params.id, deleted: true });
}
