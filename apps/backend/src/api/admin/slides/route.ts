import type { AuthenticatedMedusaRequest, MedusaResponse } from "@medusajs/framework/http";
import { MedusaError } from "@medusajs/framework/utils";
import { productInfo } from "../../../lib/fields";
import { checkVisible, MAX_SLIDES, readSlide, slides, today } from "../../../lib/slides";

export async function GET(req: AuthenticatedMedusaRequest, res: MedusaResponse) {
  const list = await slides(req.scope).listHomeSlides({}, { take: 100, order: { position: "ASC", created_at: "ASC" } }), d = today();
  const info = await productInfo(req.scope, list.flatMap((s) => s.product_id ?? []));
  res.json({
    slides: list.map((s) => {
      const p = s.product_id ? info.get(s.product_id) : undefined;
      const state = !s.visible ? "hidden" : s.kind === "product" && p?.status !== "published" ? "no_product" : s.starts_on && s.starts_on > d ? "scheduled" : s.ends_on && s.ends_on < d ? "ended" : "live";
      return { ...s, state, product: p ? { id: p.id, title: p.title, thumbnail: p.thumbnail } : null };
    }),
  });
}

export async function POST(req: AuthenticatedMedusaRequest, res: MedusaResponse) {
  const data = await readSlide(req.scope, req.body), service = slides(req.scope);
  if (data.visible) await checkVisible(req.scope);
  const list = await service.listHomeSlides({}, { take: 100, select: ["id", "position"] });
  if (list.length >= MAX_SLIDES) throw new MedusaError(MedusaError.Types.INVALID_DATA, `You can keep up to ${MAX_SLIDES} slides. Delete one first.`);
  res.status(201).json({ slide: await service.createHomeSlides({ ...data, position: Math.max(-1, ...list.map((s) => s.position)) + 1 }) });
}
