import type { SubscriberArgs, SubscriberConfig } from "@medusajs/framework";
import { ContainerRegistrationKeys } from "@medusajs/framework/utils";
import { shippedEmail } from "../lib/emails";
import { addressLines, option } from "../lib/order-text";
import { emailsOn, sendEmail } from "../lib/send-email";

/** Runs when a parcel is marked as shipped, unless "Send notification" was switched off in the admin. */
export default async function shipped({ event, container }: SubscriberArgs<{ id: string; no_notification?: boolean }>) {
  const logger = container.resolve(ContainerRegistrationKeys.LOGGER), id = event.data.id;
  if (event.data.no_notification) return;
  if (!(await emailsOn())) return void logger.info(`Emails are off, so no shipping update was sent for ${id}.`);
  try {
    const { data } = await container.resolve(ContainerRegistrationKeys.QUERY).graph({
      entity: "fulfillment", filters: { id },
      fields: ["id", "items.line_item_id", "items.title", "items.quantity", "labels.tracking_number", "labels.tracking_url", "order.display_id", "order.email", "order.items.id", "order.items.product_title", "order.items.variant_title", "order.items.quantity", "order.shipping_address.*"],
    });
    const f = data[0] as any, o = f?.order;
    if (!o) return void logger.warn(`No order found for parcel ${id}, so no shipping update was sent.`);
    const items = f.items.map((i: any) => { const l = o.items.find((x: any) => x.id === i.line_item_id); return { name: l?.product_title ?? i.title, option: option(l), qty: Number(i.quantity) }; });
    const count = (l: { qty?: number; quantity?: number }[]) => l.reduce((s, i) => s + Number(i.qty ?? i.quantity), 0);
    await sendEmail(container, {
      to: o.email, template: "order-shipped", key: `order-shipped-${id}`, resource: id,
      email: shippedEmail({
        number: o.display_id, first: o.shipping_address?.first_name ?? "", items, partial: count(items) < count(o.items), address: addressLines(o.shipping_address),
        parcels: (f.labels ?? []).filter((x: any) => x.tracking_number).map((x: any) => ({ number: x.tracking_number, url: /^https?:\/\//.test(x.tracking_url ?? "") ? x.tracking_url : "" })),
      }),
    });
  } catch (e) { logger.error(`EMAIL NOT SENT: shipping update for ${id}. ${(e as Error).message}`); }
}
export const config: SubscriberConfig = { event: "shipment.created" };
