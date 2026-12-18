import type { SubscriberArgs, SubscriberConfig } from "@medusajs/framework";
import { ContainerRegistrationKeys } from "@medusajs/framework/utils";
import { resetEmail } from "../lib/emails";
import { emailsOn, sendEmail } from "../lib/send-email";

/** Never log the token: whoever has it can change the password. */
export default async function passwordReset({ event, container }: SubscriberArgs<{ entity_id: string; token: string; actor_type: string }>) {
  const { entity_id, token, actor_type } = event.data;
  if (actor_type !== "customer") return;
  if (!(await emailsOn())) return void container.resolve(ContainerRegistrationKeys.LOGGER).warn("Emails are off, so a password reset was not sent.");
  await sendEmail(container, { to: entity_id, template: "password-reset", email: resetEmail(token) });
}
export const config: SubscriberConfig = { event: "auth.password_reset" };
