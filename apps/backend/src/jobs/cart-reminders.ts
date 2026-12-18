import type { MedusaContainer } from "@medusajs/framework/types";
import { ContainerRegistrationKeys } from "@medusajs/framework/utils";
import { cartReminderEmail, storeUrl } from "../lib/emails";
import { extras, isDuplicate, sign } from "../lib/extras";
import { integration } from "../lib/integrations";
import { option } from "../lib/order-text";
import { emailsOn, sendEmail } from "../lib/send-email";

const HOUR = 3_600_000;
/** One reminder for a cart that reached checkout and was left. Never for an address that said stop, or that has ordered since. */
export default async function cartReminders(container: MedusaContainer) {
  const v = await integration("reminders"); if (!v || !(await emailsOn())) return;
  const s = extras(container), query = container.resolve(ContainerRegistrationKeys.QUERY), now = Date.now();
  const { data } = await query.graph({ entity: "cart", fields: ["id", "email", "updated_at", "completed_at", "metadata", "shipping_address.first_name", "items.product_title", "items.variant_title", "items.quantity", "items.unit_price", "items.updated_at"], filters: { completed_at: null, email: { $ne: null }, updated_at: { $lt: new Date(now - Number(v.hours) * HOUR), $gt: new Date(now - 72 * HOUR) } } as never, pagination: { take: 200, order: { updated_at: "ASC" } } });
  for (const c of data as any[]) {
    if (!c.items?.length || !c.metadata?.reminder_ok) continue;
    const email = c.email.toLowerCase(), [done] = await s.listCartReminders({ cart_id: c.id }, { take: 1 }), [stopped] = await s.listCartReminders({ email, stopped: true }, { take: 1 });
    const recent = (await s.listCartReminders({ email, created_at: { $gt: new Date(now - 7 * 24 * HOUR) } } as never, { take: 1 })).length;
    if (done || stopped || recent) continue;
    const { data: orders } = await query.graph({ entity: "order", fields: ["id"], filters: { email, created_at: { $gt: c.updated_at } } as never });
    if (orders.length) continue;
    let r; try { r = await s.createCartReminders({ cart_id: c.id, email }); } catch (e) { if (isDuplicate(e)) continue; throw e; }
    await sendEmail(container, { to: c.email, template: "cart-reminder", key: `cart-reminder-${c.id}`, resource: c.id, email: cartReminderEmail({ first: c.shipping_address?.first_name ?? "", cart: c.id, stop: `${storeUrl()}/newsletter?stop=cart&id=${r.id}&key=${sign("cart-stop", r.id)}`, items: c.items.map((i: any) => ({ name: i.product_title, option: option(i), qty: Number(i.quantity), total: Number(i.unit_price) * Number(i.quantity) })) }) });
  }
}
export const config = { name: "cart-reminders", schedule: "*/20 * * * *" };
