import type { MedusaRequest, MedusaResponse } from "@medusajs/framework/http";
import { ContainerRegistrationKeys } from "@medusajs/framework/utils";
import { updateCustomersWorkflow } from "@medusajs/medusa/core-flows";
import { extras, signed } from "../../../../lib/extras";
import { invalid } from "../../../../lib/fields";

/** Stops the newsletter, the cart reminders, the price drop emails or the review requests for the address behind a link. */
export async function POST(req: MedusaRequest, res: MedusaResponse) {
  const { id, key, what } = req.body as Record<string, string>, s = extras(req.scope);
  if (what === "cart" && signed("cart-stop", String(id), key)) { const [r] = await s.listCartReminders({ id: String(id) }, { take: 1 }); if (r) return void res.json({ done: !!(await s.updateCartReminders({ id: r.id, stopped: true })) }); }
  if (what === "review" && signed("review-stop", String(id), key)) { const [r] = await s.listReviewRequests({ id: String(id) }, { take: 1 }); if (r) return void res.json({ done: !!(await s.updateReviewRequests({ id: r.id, stopped: true })) }); }
  if (what === "price" && signed("price-stop", String(id), key)) { const { data: [c] } = await req.scope.resolve(ContainerRegistrationKeys.QUERY).graph({ entity: "customer", fields: ["id", "metadata"], filters: { id: String(id) } }); if (c) { await updateCustomersWorkflow(req.scope).run({ input: { selector: { id: c.id }, update: { metadata: { ...(c.metadata ?? {}), price_alerts: "off" } } } }); return void res.json({ done: true }); } }
  if (what !== "cart" && what !== "price" && what !== "review" && signed("newsletter", String(id), key)) { const [r] = await s.listSubscribers({ id: String(id) }, { take: 1 }); if (r) return void res.json({ done: !!(await s.updateSubscribers({ id: r.id, status: "unsubscribed" })) }); }
  throw invalid("This link does not work.");
}
