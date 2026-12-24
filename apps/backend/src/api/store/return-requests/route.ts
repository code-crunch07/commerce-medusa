import type { AuthenticatedMedusaRequest, MedusaResponse } from "@medusajs/framework/http";
import { z } from "@medusajs/framework/zod";
import { getOrderDetailWorkflow } from "@medusajs/medusa/core-flows";
import { returnCustomerEmail, returnStoreEmail } from "../../../lib/emails";
import { extras, isDuplicate } from "../../../lib/extras";
import { invalid, read, words } from "../../../lib/fields";
import { option } from "../../../lib/order-text";
import { emailsOn, sendEmail, shopEmail } from "../../../lib/send-email";

export async function GET(req: AuthenticatedMedusaRequest, res: MedusaResponse) {
  const l = await extras(req.scope).listReturnRequests({ customer_id: req.auth_context.actor_id }, { take: 100, order: { created_at: "DESC" } });
  res.json({ requests: l.map((r) => ({ id: r.id, order_id: r.order_id, status: r.status, kind: r.kind, reply: r.reply })) });
}
const Body = z.object({ order_id: z.string().max(60), kind: z.enum(["refund", "replace"]), reason: z.enum(["Does not fit my device", "Wrong size", "Faulty or damaged", "Wrong item received", "No longer needed", "Something else"], { message: "Choose a reason." }), note: words("the note", 1000),
  items: z.array(z.object({ id: z.string().max(60), quantity: z.number().int().min(1).max(999) })).min(1, "Choose at least one item.").max(100) });
const DAYS = 7;
export async function POST(req: AuthenticatedMedusaRequest, res: MedusaResponse) {
  const b = read(Body, req.body), customer_id = req.auth_context.actor_id, s = extras(req.scope), gone = () => invalid("This order cannot be returned here. Please message us.");
  const { result } = await getOrderDetailWorkflow(req.scope).run({ input: { order_id: b.order_id, fields: ["id", "display_id", "customer_id", "email", "status", "fulfillment_status", "items.*", "fulfillments.delivered_at", "fulfillments.canceled_at", "shipping_address.first_name", "shipping_address.last_name"] } }).catch(() => { throw gone(); });
  const o = result as any;
  if (o.customer_id !== customer_id || o.status === "canceled" || o.fulfillment_status !== "delivered") throw gone();
  const last = (o.fulfillments ?? []).filter((f: any) => !f.canceled_at && f.delivered_at).map((f: any) => +new Date(f.delivered_at)).sort().at(-1);
  if (last && Date.now() - last > DAYS * 86_400_000) throw invalid(`Returns close ${DAYS} days after delivery. Please message us if the item is faulty.`);
  if (new Set(b.items.map((i) => i.id)).size !== b.items.length) throw gone();
  const items = b.items.map((i) => { const l = o.items.find((x: any) => x.id === i.id); if (!l || l.metadata?.gift || l.metadata?.gift_card || i.quantity > Number(l.quantity)) throw gone(); return { id: l.id, name: l.product_title as string, option: option(l), qty: i.quantity }; });
  const name = [o.shipping_address?.first_name, o.shipping_address?.last_name].filter(Boolean).join(" ") || o.email, number = String(o.display_id);
  const x = await s.createReturnRequests({ order_id: o.id, order_number: number, customer_id, email: o.email, name, kind: b.kind, reason: b.reason, note: b.note || null, items: items as never }).catch((e) => { throw isDuplicate(e) ? invalid("You have already sent a return request for this order.") : e; });
  if (await emailsOn()) {
    await sendEmail(req.scope, { to: await shopEmail(), replyTo: o.email, template: "return-store", key: `return-store-${x.id}`, resource: x.id, email: returnStoreEmail({ id: x.id, number, name, email: o.email, kind: b.kind, reason: b.reason, note: b.note || null, items }) });
    await sendEmail(req.scope, { to: o.email, template: "return-new", key: `return-new-${x.id}`, resource: x.id, email: returnCustomerEmail({ first: o.shipping_address?.first_name ?? "", number, status: "new", kind: b.kind, reply: null }) });
  }
  res.status(201).json({ id: x.id, status: "new" });
}
