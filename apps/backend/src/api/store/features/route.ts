import type { MedusaRequest, MedusaResponse } from "@medusajs/framework/http";
import { giftRules } from "../../../lib/gift";
import { cardRules } from "../../../lib/gift-cards";
import { integration } from "../../../lib/integrations";
import { pointRules } from "../../../lib/points";

/** Lets the shop only offer what is really connected. Only public IDs, never keys. */
export async function GET(_: MedusaRequest, res: MedusaResponse) {
  const [brevo, google, msg91, ga4, meta, shiprocket, invoice, reminders, prices, merchant, noindex, clarity, points] = await Promise.all(["brevo", "google", "msg91", "ga4", "meta", "shiprocket", "invoice", "reminders", "price_drop", "merchant", "noindex", "clarity"].map((k) => integration(k).catch(() => null)).concat(pointRules().catch(() => null) as never)), [wrap, cards] = await Promise.all([giftRules().catch(() => null), cardRules().catch(() => null)]);
  res.json({ emails: !!brevo, google: !!google, otp: !!msg91, ga4: ga4?.id ?? null, meta: meta?.id ?? null, delivery: !!shiprocket, invoice: !!invoice, reminders: !!(brevo && reminders), points, prices: !!(brevo && prices), merchant: !!merchant, hidden: !!noindex, clarity: clarity?.id ?? null, gift: wrap, cards });
}
