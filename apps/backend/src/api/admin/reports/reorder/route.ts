import type { AuthenticatedMedusaRequest, MedusaResponse } from "@medusajs/framework/http";
import { invalid } from "../../../../lib/fields";
import { integration } from "../../../../lib/integrations";
import { lowStock, sendLowStock } from "../../../../lib/low-stock";
import { emailsOn, shopEmail } from "../../../../lib/send-email";

export async function GET(req: AuthenticatedMedusaRequest, res: MedusaResponse) {
  const emails = await emailsOn();
  res.json({ ...(await lowStock(req.scope)), daily: !!(await integration("low_stock")), emails, to: emails ? await shopEmail() : null });
}
/** "Email me this list now". */
export async function POST(req: AuthenticatedMedusaRequest, res: MedusaResponse) {
  if (!(await emailsOn())) throw invalid("Connect Brevo under Integrations first.");
  const r = await sendLowStock(req.scope);
  if (!r.items) throw invalid("Nothing is running low, so there is nothing to send.");
  if (!r.sent) throw invalid("The email could not be sent. Check Brevo under Integrations.");
  res.json({ to: await shopEmail() });
}
