import type { AuthenticatedMedusaRequest, MedusaResponse } from "@medusajs/framework/http";
import { Modules } from "@medusajs/framework/utils";
import { z } from "@medusajs/framework/zod";
import { cancelOrderWorkflow, getOrderDetailWorkflow, updateOrderWorkflow } from "@medusajs/medusa/core-flows";
import { cancelEmail, orderChangeStoreEmail } from "../../../lib/emails";
import { extras } from "../../../lib/extras";
import { invalid, read } from "../../../lib/fields";
import { emailsOn, sendEmail, shopEmail } from "../../../lib/send-email";

const text = (what: string, max: number) => z.string({ message: `Enter ${what}.` }).trim().min(2, `Enter ${what}.`).max(max, `Use at most ${max} characters.`);
const Address = z.object({ name: text("the full name", 80), a1: text("the flat, house or building", 120), a2: text("the area and street", 120), lm: z.string().trim().max(80).default(""), city: text("the city", 60),
  pin: z.string().regex(/^[1-9]\d{5}$/, "Enter a valid 6-digit pincode."), tel: z.string().regex(/^[6-9]\d{9}$/, "Enter a 10-digit mobile number.") });
const Body = z.discriminatedUnion("action", [z.object({ action: z.literal("cancel"), order_id: z.string().max(60) }), z.object({ action: z.literal("address"), order_id: z.string().max(60), address: Address })], { message: "Choose what to change." });
/** Customers can cancel an order, or change where it goes, until it is packed. */
export const canChange = (o: any) => o.status === "pending" && o.fulfillment_status === "not_fulfilled" && !(o.fulfillments ?? []).some((f: any) => !f.canceled_at);
export async function POST(req: AuthenticatedMedusaRequest, res: MedusaResponse) {
  const b = read(Body, req.body), customer_id = req.auth_context.actor_id, gone = () => invalid("This order is already packed, so it cannot be changed here. Please message us on WhatsApp.");
  const load = async () => (await getOrderDetailWorkflow(req.scope).run({ input: { order_id: b.order_id, fields: ["id", "display_id", "customer_id", "email", "status", "fulfillment_status", "fulfillments.id", "fulfillments.canceled_at", "shipping_address.*", "items.metadata", "payment_collections.status", "payment_collections.captured_amount"] } }).catch(() => { throw invalid("We cannot find that order."); })).result as any;
  // The same lock as checkout uses for this order, so two clicks cannot both run.
  const out = await req.scope.resolve(Modules.LOCKING).execute(`my-order-${b.order_id}`, async () => {
    const o = await load(); if (o.customer_id !== customer_id) throw invalid("We cannot find that order.");
    if (!canChange(o)) throw gone();
    const number = o.display_id as number, first = o.shipping_address?.first_name ?? "", on = await emailsOn();
    if (b.action === "cancel") {
      if ((o.items ?? []).some((i: any) => i.metadata?.gift_card)) throw invalid("This order has a gift card, which is already made. Please message us to cancel it.");
      const paid = (o.payment_collections ?? []).some((p: any) => Number(p.captured_amount) > 0);
      await cancelOrderWorkflow(req.scope).run({ input: { order_id: o.id, canceled_by: customer_id } });
      const points = (await extras(req.scope).listPointsEntries({ order_id: o.id, kind: "use", state: "done" }, { take: 1 })).length > 0;
      if (on) {
        await sendEmail(req.scope, { to: o.email, template: "order-cancel", key: `order-cancel-${o.id}`, resource: o.id, email: cancelEmail({ first, number, paid, points }) });
        await sendEmail(req.scope, { to: await shopEmail(), replyTo: o.email, template: "order-cancel-store", key: `order-cancel-store-${o.id}`, resource: o.id, email: orderChangeStoreEmail({ number, what: "cancelled by the customer", lines: [paid ? "The payment is being refunded automatically." : "No payment was taken.", "Nothing needs packing."] }) });
      }
      return { status: "canceled" };
    }
    const a = b.address, [firstName, ...rest] = a.name.split(/\s+/), old = o.shipping_address ?? {};
    // A different state changes the GST on the invoice, so that needs a new order.
    await updateOrderWorkflow(req.scope).run({ input: { id: o.id, user_id: customer_id, shipping_address: { first_name: firstName, last_name: rest.join(" ") || "", address_1: a.a1, address_2: a.a2, metadata: { ...(old.metadata ?? {}), landmark: a.lm || null }, city: a.city, postal_code: a.pin, phone: `+91${a.tel}`, province: old.province, country_code: old.country_code } } as never });
    if (on) await sendEmail(req.scope, { to: await shopEmail(), replyTo: o.email, template: "order-address", key: `order-address-${o.id}-${Date.now()}`, resource: o.id, email: orderChangeStoreEmail({ number, what: "new delivery address", lines: ["Pack it for this address:", a.name, a.a1, [a.a2, a.lm].filter(Boolean).join(", "), `${a.city} ${a.pin}, ${old.province ?? ""}`, `Mobile +91 ${a.tel}`] }) });
    return { status: "changed" };
  }, { timeout: 20 });
  res.json(out);
}
