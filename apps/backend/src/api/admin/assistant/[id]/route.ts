import type { AuthenticatedMedusaRequest, MedusaResponse } from "@medusajs/framework/http";
import { z } from "@medusajs/framework/zod";
import { read } from "../../../../lib/fields";
import { reply, resume } from "../../../../lib/whatsapp";

const Body = z.object({ text: z.string().trim().min(1, "Type a message.").max(2000, "Keep the message to 2000 characters.").optional(), helper: z.literal(true).optional() });
/** Answers a WhatsApp customer in person, or lets the helper answer again. */
export async function POST(req: AuthenticatedMedusaRequest, res: MedusaResponse) {
  const b = read(Body, req.body);
  if (b.text) await reply(req.scope, req.params.id, b.text); else if (b.helper) await resume(req.scope, req.params.id);
  res.json({ ok: true });
}
