import type { SubscriberArgs, SubscriberConfig } from "@medusajs/framework";
import { ContainerRegistrationKeys } from "@medusajs/framework/utils";
import { quoteCustomerEmail, quoteStoreEmail } from "../lib/emails";
import { emailsOn, sendEmail, shopEmail } from "../lib/send-email";
import { QUOTE, type QuoteItem } from "../modules/quote";
import type QuoteService from "../modules/quote/service";

/** Tells the shop about a new quote request, and the customer that it arrived. */
export default async function quoteRequested({ event, container }: SubscriberArgs<{ id: string }>) {
  const logger = container.resolve(ContainerRegistrationKeys.LOGGER), id = event.data.id;
  if (!(await emailsOn())) return void logger.info(`Emails are off. Quote request ${id} is in the admin under Quotes.`);
  try {
    const q = await container.resolve<QuoteService>(QUOTE).retrieveQuoteRequest(id), items = q.items as unknown as QuoteItem[];
    await sendEmail(container, { to: await shopEmail(), replyTo: q.email, template: "quote-store", key: `quote-store-${id}`, resource: id, email: quoteStoreEmail({ ...q, items }) });
    await sendEmail(container, { to: q.email, template: "quote-customer", key: `quote-customer-${id}`, resource: id, email: quoteCustomerEmail(q.number, items) });
  } catch (e) { logger.error(`EMAIL NOT SENT: quote request ${id}. ${(e as Error).message}`); }
}
export const config: SubscriberConfig = { event: "quote.requested" };
