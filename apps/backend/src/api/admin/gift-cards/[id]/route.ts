import { randomUUID } from "crypto";
import type { AuthenticatedMedusaRequest, MedusaResponse } from "@medusajs/framework/http";
import { z } from "@medusajs/framework/zod";
import { EMAIL, extras } from "../../../../lib/extras";
import { invalid, line, read } from "../../../../lib/fields";
import { balances, cardLock, sendCard } from "../../../../lib/gift-cards";
import { emailsOn } from "../../../../lib/send-email";

const one = async (req: AuthenticatedMedusaRequest) => { const [k] = await extras(req.scope).listGiftCards({ id: req.params.id }, { take: 1 }); if (!k) throw invalid("This gift card no longer exists."); return k; };
export async function GET(req: AuthenticatedMedusaRequest, res: MedusaResponse) {
  const k = await one(req), entries = await extras(req.scope).listGiftCardEntries({ card_id: k.id, state: "done" }, { take: 200, order: { created_at: "DESC" } });
  res.json({ card: { ...k, left: (await balances(req.scope, [k.id])).get(k.id)!.left }, entries, emails: await emailsOn() });
}
const Body = z.discriminatedUnion("action", [
  z.object({ action: z.literal("block"), on: z.boolean() }), z.object({ action: z.literal("send"), email: z.string().trim().toLowerCase().max(200).regex(EMAIL, "Enter a valid email address.") }),
  z.object({ action: z.literal("change"), amount: z.number({ message: "Enter an amount." }).refine((n) => n !== 0 && Math.abs(n) <= 500_000, "Enter an amount."), note: line("a reason", 200) }),
], { message: "Choose what to change." });
export async function POST(req: AuthenticatedMedusaRequest, res: MedusaResponse) {
  const b = read(Body, req.body), k = await one(req), s = extras(req.scope);
  if (b.action === "block") await s.updateGiftCards({ id: k.id, blocked: b.on });
  if (b.action === "send") {
    if (!(await emailsOn())) throw invalid("Emails are off. Connect Brevo under Integrations first."); if (k.blocked) throw invalid("This card is stopped. Switch it on again first.");
    await s.updateGiftCards({ id: k.id, to_email: b.email }); if (!(await sendCard(req.scope, k.id, true))) throw invalid("The email could not be sent. Check Brevo under Integrations.");
  }
  if (b.action === "change") await cardLock(req.scope, k.id, async () => {
    const { left, held } = (await balances(req.scope, [k.id])).get(k.id)!; if (left - held + b.amount < 0) throw invalid(`Only ₹${(left - held).toLocaleString("en-IN")} can be taken off this card.`);
    await s.createGiftCardEntries({ card_id: k.id, kind: "change", amount: Math.round(b.amount * 100) / 100, key: `change:${randomUUID()}`, note: b.note, by: req.auth_context.actor_id });
  });
  res.json({ saved: true });
}
