import type { SubscriberArgs, SubscriberConfig } from "@medusajs/framework";

/** A paid order that could not be created needs a person to look at it. */
export default async function webhookFailed({ event, container }: SubscriberArgs<{ provider: string; error?: { message?: string } }>) {
  container.resolve("logger").error(`PAYMENT NEEDS A CHECK: a ${event.data.provider} payment notice could not be turned into an order (${event.data.error?.message}). Compare the payment provider's dashboard with Orders.`);
}
export const config: SubscriberConfig = { event: "payment.webhook_failed" };
