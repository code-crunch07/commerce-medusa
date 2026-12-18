import type { AuthenticatedMedusaRequest, MedusaResponse } from "@medusajs/framework/http";
import { extras, page } from "../../../lib/extras";
import { productInfo } from "../../../lib/fields";

export async function GET(req: AuthenticatedMedusaRequest, res: MedusaResponse) {
  const { status, q, stars, product } = req.query as Record<string, string | undefined>, p = page(req.query);
  const [l, count] = await extras(req.scope).listAndCountReviews({ ...(["pending", "approved", "rejected"].includes(status!) ? { status } : {}), ...(/^[1-5]$/.test(stars ?? "") ? { rating: Number(stars) } : {}), ...(product ? { product_id: String(product).slice(0, 60) } : {}), ...(q ? { q: String(q).slice(0, 100) } : {}) } as never, { ...p, order: { created_at: "DESC" } });
  const info = await productInfo(req.scope, [...new Set(l.map((r) => r.product_id))]);
  // A deleted product has no page to open.
  res.json({ reviews: l.map((r) => ({ ...r, product: info.has(r.product_id) ? { thumbnail: info.get(r.product_id)!.thumbnail } : null })), count, offset: p.skip, limit: p.take });
}
