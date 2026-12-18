import type { AuthenticatedMedusaRequest, MedusaResponse } from "@medusajs/framework/http";
import { z } from "@medusajs/framework/zod";
import { extras } from "../../../../lib/extras";
import { read, words } from "../../../../lib/fields";

/** The shop can publish, hide or answer a review. The customer's own words cannot be changed. */
export async function POST(req: AuthenticatedMedusaRequest, res: MedusaResponse) {
  const b = read(z.object({ status: z.enum(["pending", "approved", "rejected"]).optional(), reply: words("the reply", 1000).optional() }), req.body), s = extras(req.scope);
  await s.retrieveReview(req.params.id);
  res.json({ review: await s.updateReviews({ id: req.params.id, ...(b.status ? { status: b.status } : {}), ...((req.body as any)?.reply !== undefined ? { reply: b.reply || null } : {}) }) });
}
