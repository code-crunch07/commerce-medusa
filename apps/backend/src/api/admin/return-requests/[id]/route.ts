import type { AuthenticatedMedusaRequest, MedusaResponse } from "@medusajs/framework/http";
import { z } from "@medusajs/framework/zod";
import { returnCustomerEmail } from "../../../../lib/emails";
import { extras } from "../../../../lib/extras";
import { invalid, read, text } from "../../../../lib/fields";
import { CONTACT, menus } from "../../../../lib/menus";
import { emailsOn, sendEmail } from "../../../../lib/send-email";
import { type Item, orderOf, photosOf } from "../../../../lib/shop-returns";

export async function GET(req: AuthenticatedMedusaRequest, res: MedusaResponse) {
  const r = await extras(req.scope).retrieveReturnRequest(req.params.id), items = r.items as unknown as Item[];
  const [order, photos, [saved], emails] = await Promise.all([orderOf(req.scope, r.order_id, items), photosOf(req.scope, items), menus(req.scope).listSiteMenus({ key: "contact" }, { take: 1 }), emailsOn()]);
  res.json({ request: { ...r, items: items.map((i) => ({ ...i, photo: photos.get(i.id) ?? null, price: order?.prices[i.id] ?? null })) }, order, address: ((saved?.settings ?? CONTACT) as typeof CONTACT).address, emails });
}
const NEXT: Record<string, string[]> = { new: ["approved", "declined"], approved: ["done", "declined"], declined: ["approved"], done: [] };
export async function POST(req: AuthenticatedMedusaRequest, res: MedusaResponse) {
  const b = read(z.object({ status: z.enum(["approved", "declined", "done"]), reply: text("the message", 1000) }), req.body), s = extras(req.scope), old = await s.retrieveReturnRequest(req.params.id);
  if (!NEXT[old.status].includes(b.status)) throw invalid("This request has changed. Refresh the page and try again.");
  if (b.status === "declined" && !b.reply) throw invalid("Tell the customer why you decline.");
  const request = await s.updateReturnRequests({ id: old.id, status: b.status, reply: b.reply || null });
  const emailed = (await emailsOn()) && (await sendEmail(req.scope, { to: old.email, template: `return-${b.status}`, resource: old.id, email: returnCustomerEmail({ first: old.name.includes("@") ? "" : old.name.split(" ")[0], number: old.order_number, status: b.status, kind: old.kind, reply: b.reply || null }) }));
  res.json({ request, emailed });
}
