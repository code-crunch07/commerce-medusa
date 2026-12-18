import type { MedusaRequest, MedusaResponse } from "@medusajs/framework/http";
import { slides, today } from "../../../lib/slides";

/** The slides to show today, in order. */
export async function GET(req: MedusaRequest, res: MedusaResponse) {
  const all = await slides(req.scope).listHomeSlides({ visible: true }, { take: 100, order: { position: "ASC", created_at: "ASC" } }), d = today();
  res.json({
    slides: all.filter((s) => (!s.starts_on || s.starts_on <= d) && (!s.ends_on || s.ends_on >= d))
      .map(({ id, kind, label, title, text, points, tone, product_id, image_url, mobile_image_url, overlay, ink, link, button }) => ({ id, kind, label, title, text, points, tone, product_id, image_url, mobile_image_url, overlay, ink, link, button })),
  });
}
