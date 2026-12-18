import type { SubscriberArgs, SubscriberConfig } from "@medusajs/framework";
import { giveBack, settle } from "../lib/points";

/** Deducts points used on a new order, and returns them when an order is cancelled. */
export default async function pointsOrder({ event, container }: SubscriberArgs<{ id: string }>) {
  await settle(container);
  if (event.name === "order.canceled") await giveBack(container, event.data.id);
}
export const config: SubscriberConfig = { event: ["order.placed", "order.canceled"] };
