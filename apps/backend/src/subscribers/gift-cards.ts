import type { SubscriberArgs, SubscriberConfig } from "@medusajs/framework";
import { issueCards, settleCards, undoCards } from "../lib/gift-cards";

/** Takes money off used gift cards, makes the ones that were bought, and undoes both when an order is cancelled. */
export default async function giftCards({ event, container }: SubscriberArgs<{ id: string }>) {
  if (event.name === "payment.captured") return issueCards(container);
  await settleCards(container);
  if (event.name === "order.canceled") await undoCards(container, event.data.id);
}
export const config: SubscriberConfig = { event: ["order.placed", "order.canceled", "payment.captured"] };
