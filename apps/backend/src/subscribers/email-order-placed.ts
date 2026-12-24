import type { SubscriberArgs, SubscriberConfig } from "@medusajs/framework";
import { ContainerRegistrationKeys } from "@medusajs/framework/utils";
import { getOrderDetailWorkflow } from "@medusajs/medusa/core-flows";
import { orderEmail } from "../lib/emails";
import { giftPaid, giftUsed } from "../lib/invoice";
import { addressLines, option } from "../lib/order-text";
import { emailsOn, sendEmail } from "../lib/send-email";

export default async function orderPlaced({ event, container }: SubscriberArgs<{ id: string }>) {
  const logger = container.resolve(ContainerRegistrationKeys.LOGGER), id = event.data.id;
  if (!(await emailsOn())) return void logger.info(`Emails are off, so no confirmation was sent for ${id}.`);
  try {
    const { result } = await getOrderDetailWorkflow(container).run({ input: { order_id: id, fields: ["id", "display_id", "email", "total", "credit_lines.*", "shipping_total", "payment_status", "items.*", "items.adjustments.*", "shipping_address.*", "billing_address.*", "payment_collections.payments.provider_id"] } });
    const o = result as any, items = o.items.map((i: any) => ({ name: i.product_title, option: option(i), qty: Number(i.quantity), total: Number(i.unit_price) * Number(i.quantity) }));
    const sum = items.reduce((s: number, i: { total: number }) => s + i.total, 0), total = Number(o.total), shipping = Number(o.shipping_total), card = giftUsed(o), payments = (o.payment_collections ?? []).flatMap((c: any) => c.payments ?? []);
    await sendEmail(container, {
      to: o.email, template: "order-placed", key: `order-placed-${id}`, resource: id,
      email: orderEmail({
        id, number: o.display_id, first: o.shipping_address?.first_name ?? "", items, shipping, total, discount: Math.round((sum + shipping - total - card) * 100) / 100, card, code: o.items.flatMap((i: any) => i.adjustments ?? [])[0]?.code ?? "",
        test: payments.some((x: any) => x.provider_id === "pp_system_default"), paid: o.payment_status === "captured" || giftPaid(o),
        address: addressLines(o.shipping_address), phone: String(o.shipping_address?.phone ?? "").replace(/^(\+91)(\d{5})/, "$1 $2 "), gstin: String(o.billing_address?.metadata?.gstin ?? ""), business: o.billing_address?.company ?? "",
      }),
    });
  } catch (e) { logger.error(`EMAIL NOT SENT: confirmation for ${id}. ${(e as Error).message}`); }
}
export const config: SubscriberConfig = { event: "order.placed" };
