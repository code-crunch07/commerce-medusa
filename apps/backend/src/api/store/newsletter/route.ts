import type { MedusaRequest, MedusaResponse } from "@medusajs/framework/http";
import { confirmSubscriptionEmail, storeUrl } from "../../../lib/emails";
import { emailOf, extras, sign } from "../../../lib/extras";
import { invalid } from "../../../lib/fields";
import { emailsOn, sendEmail } from "../../../lib/send-email";

/** Saves the address and asks it to confirm. The answer is the same whether or not it was known, so nobody can look people up. */
export async function POST(req: MedusaRequest, res: MedusaResponse) {
  const email = emailOf((req.body as Record<string, unknown>)?.email), s = extras(req.scope), on = await emailsOn();
  if (!email) throw invalid("Enter a valid email address.");
  let [x] = await s.listSubscribers({ email }, { take: 1 });
  x ??= await s.createSubscribers({ email });
  if (x.status === "unsubscribed") x = await s.updateSubscribers({ id: x.id, status: "pending" });
  if (x.status === "pending" && on) await sendEmail(req.scope, { to: email, template: "newsletter-confirm", resource: x.id, email: confirmSubscriptionEmail(`${storeUrl()}/newsletter?id=${x.id}&key=${sign("newsletter", x.id)}`) });
  res.status(201).json({ confirm: on });
}
