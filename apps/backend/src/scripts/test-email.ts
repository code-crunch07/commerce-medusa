import type { ExecArgs } from "@medusajs/framework/types";
import { ContainerRegistrationKeys } from "@medusajs/framework/utils";
import { testEmail } from "../lib/emails";
import { emailsOn, sendEmail } from "../lib/send-email";

/** npx medusa exec ./src/scripts/test-email.ts you@example.com */
export default async function run({ container, args }: ExecArgs) {
  const logger = container.resolve(ContainerRegistrationKeys.LOGGER), to = args[0];
  if (!(await emailsOn())) return void logger.error("Emails are off. Connect Brevo under Integrations in the admin first.");
  if (!to?.includes("@")) return void logger.error("Add the address to send to, for example: npx medusa exec ./src/scripts/test-email.ts you@example.com");
  await sendEmail(container, { to, template: "test", email: testEmail() });
}
