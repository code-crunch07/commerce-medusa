import type { MedusaContainer } from "@medusajs/framework/types";
import { forgetChats } from "../lib/assistant";

/** Deletes old chats with the shopping helper. */
export default async function chats(container: MedusaContainer) { await forgetChats(container); }
export const config = { name: "old-chats", schedule: "40 3 * * *" };
