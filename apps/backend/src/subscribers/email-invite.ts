import type { SubscriberArgs, SubscriberConfig } from "@medusajs/framework";
import { ContainerRegistrationKeys, Modules } from "@medusajs/framework/utils";
import { inviteEmail } from "../lib/emails";
import { emailsOn, sendEmail } from "../lib/send-email";

/** Never log the token: whoever has it can join the admin. Without Brevo the link is copied by hand from the Team page. */
export default async function invite({ event, container }: SubscriberArgs<{ id: string }>) {
  if (!(await emailsOn())) return void container.resolve(ContainerRegistrationKeys.LOGGER).info("Emails are off, so an invitation was not sent.");
  const x = await container.resolve(Modules.USER).retrieveInvite(event.data.id), admin = (process.env.ADMIN_URL || "http://localhost:9000/app").replace(/\/+$/, "");
  await sendEmail(container, { to: x.email, template: "team-invite", email: inviteEmail(`${admin}/invite?token=${encodeURIComponent(x.token)}`) });
}
export const config: SubscriberConfig = { event: ["invite.created", "invite.resent"] };
