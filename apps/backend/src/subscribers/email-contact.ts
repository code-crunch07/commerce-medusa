import type { SubscriberArgs, SubscriberConfig } from "@medusajs/framework";
import { ContainerRegistrationKeys } from "@medusajs/framework/utils";
import { contactEmail } from "../lib/emails";
import { emailsOn, sendEmail, shopEmail } from "../lib/send-email";
import { CONTACT } from "../modules/contact";
import type ContactService from "../modules/contact/service";

/** Passes a contact page message on to the shop. */
export default async function contactReceived({ event, container }: SubscriberArgs<{ id: string }>) {
  const logger = container.resolve(ContainerRegistrationKeys.LOGGER), id = event.data.id;
  if (!(await emailsOn())) return void logger.info(`Emails are off. Message ${id} is in the admin under Messages.`);
  try {
    const m = await container.resolve<ContactService>(CONTACT).retrieveContactMessage(id);
    await sendEmail(container, { to: await shopEmail(), replyTo: m.email, template: "contact", key: `contact-${id}`, resource: id, email: contactEmail(m) });
  } catch (e) { logger.error(`EMAIL NOT SENT: message ${id}. ${(e as Error).message}`); }
}
export const config: SubscriberConfig = { event: "contact.received" };
