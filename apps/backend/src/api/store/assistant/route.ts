import type { MedusaResponse, MedusaStoreRequest } from "@medusajs/framework/http";
import { z } from "@medusajs/framework/zod";
import { answer, noteChat, openChat, problemOf } from "../../../lib/assistant";
import { invalid, read } from "../../../lib/fields";

const Body = z.object({
  chat: z.string().max(60).nullish(), text: z.string().trim().max(400).nullish(),
  did: z.object({ what: z.enum(["chose", "added", "review"]), product: z.string().max(200).default(""), option: z.string().max(100).default(""), cart: z.string().regex(/^cart_[A-Za-z0-9]{10,50}$/).nullish() }).nullish(),
});
/** One message to the shopping helper, or a note about a button the customer used in it. */
export async function POST(req: MedusaStoreRequest, res: MedusaResponse) {
  const b = read(Body, req.body), chat = await openChat(req.scope, b.chat);
  if (b.did) { if (chat) await noteChat(req.scope, chat, b.did.what, b.did.product, b.did.option, b.did.cart ?? null); return void res.json({ ok: true }); }
  if (!b.text) throw invalid("Type a message.");
  res.json(await answer(req.scope, chat, b.text, req.publishable_key_context?.sales_channel_ids?.[0]).catch((e) => { throw problemOf(req.scope, e); }));
}
