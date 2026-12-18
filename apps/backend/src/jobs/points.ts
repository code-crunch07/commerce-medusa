import type { MedusaContainer } from "@medusajs/framework/types";
import { award, settle, tidy } from "../lib/points";

/** Adds points for delivered orders. Also catches up on used points if the server stopped right after an order. */
export default async function points(container: MedusaContainer) { await settle(container); await award(container); await tidy(container); }
export const config = { name: "points", schedule: "40 * * * *" };
