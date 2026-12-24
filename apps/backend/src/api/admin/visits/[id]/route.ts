import type { AuthenticatedMedusaRequest, MedusaResponse } from "@medusajs/framework/http";
import { z } from "@medusajs/framework/zod";
import { extras } from "../../../../lib/extras";
import { invalid, read } from "../../../../lib/fields";
import { emailsOn } from "../../../../lib/send-email";
import { cancelVisit } from "../../../../lib/visits";

/** Says how a visit went, or cancels it and tells the customer. */
export async function POST(req: AuthenticatedMedusaRequest, res: MedusaResponse) {
  const { status } = read(z.object({ status: z.enum(["done", "missed", "booked", "cancelled"]) }), req.body), s = extras(req.scope), [v] = await s.listVisits({ id: req.params.id }, { take: 1 });
  if (!v || v.status === "cancelled") throw invalid("This booking is cancelled or no longer exists. Refresh the page.");
  if (status === "cancelled") await cancelVisit(req.scope, v.id, "shop"); else await s.updateVisits({ id: v.id, status });
  res.json({ emailed: status === "cancelled" && !!v.email && (await emailsOn()) });
}
