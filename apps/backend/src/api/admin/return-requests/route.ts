import type { AuthenticatedMedusaRequest, MedusaResponse } from "@medusajs/framework/http";
import { extras, page } from "../../../lib/extras";
import { type Item, photosOf } from "../../../lib/shop-returns";

export async function GET(req: AuthenticatedMedusaRequest, res: MedusaResponse) {
  const { status, q, order_id } = req.query as Record<string, string | undefined>, p = page(req.query);
  const [l, count] = await extras(req.scope).listAndCountReturnRequests({ ...(["new", "approved", "declined", "done"].includes(status!) ? { status } : {}), ...(order_id ? { order_id: String(order_id).slice(0, 60) } : {}), ...(q ? { q: String(q).slice(0, 100) } : {}) } as never, { ...p, order: { created_at: "DESC" } });
  const items = (r: { items: unknown }) => r.items as Item[], photos = await photosOf(req.scope, l.flatMap(items));
  res.json({ requests: l.map((r) => ({ ...r, photos: items(r).map((i) => photos.get(i.id)).filter(Boolean).slice(0, 3) })), count, offset: p.skip, limit: p.take });
}
