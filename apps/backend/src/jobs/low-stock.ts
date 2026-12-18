import type { MedusaContainer } from "@medusajs/framework/types";
import { integration } from "../lib/integrations";
import { sendLowStock } from "../lib/low-stock";
import { emailsOn } from "../lib/send-email";

/** From 9 in the morning in India, one email a day with what to reorder. Trying each hour means a server that was off at 9 still sends it. */
export default async function lowStockJob(container: MedusaContainer) {
  const now = new Date(Date.now() + 5.5 * 3_600_000).toISOString();
  if (Number(now.slice(11, 13)) < 9 || !(await integration("low_stock")) || !(await emailsOn())) return;
  await sendLowStock(container, `low-stock-${now.slice(0, 10)}`);
}
export const config = { name: "low-stock", schedule: "5 * * * *" };
