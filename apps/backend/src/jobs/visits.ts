import type { MedusaContainer } from "@medusajs/framework/types";
import { sendCards, settleCards } from "../lib/gift-cards";
import { remindVisits } from "../lib/visits";

/** Reminds customers of tomorrow's visit, and sends gift cards on the day the buyer chose. Also catches up on gift cards if the server stopped right after an order. */
export default async function visits(container: MedusaContainer) { await remindVisits(container); await settleCards(container); await sendCards(container); }
export const config = { name: "visits-and-gift-cards", schedule: "20 * * * *" };
