import type { MedusaContainer } from "@medusajs/framework/types";
import { ContainerRegistrationKeys, getVariantAvailability } from "@medusajs/framework/utils";
import { backInStockEmail } from "../lib/emails";
import { extras } from "../lib/extras";
import { emailsOn, sendEmail } from "../lib/send-email";

/** Emails people once when the option they wanted can be bought again. */
export default async function stockAlerts(container: MedusaContainer) {
  if (!(await emailsOn())) return;
  const s = extras(container), query = container.resolve(ContainerRegistrationKeys.QUERY), l = await s.listStockAlerts({ sent_at: null } as never, { take: 500, order: { created_at: "ASC" } });
  if (!l.length) return;
  const ids = [...new Set(l.map((a) => a.variant_id))], { data: [store] } = await query.graph({ entity: "store", fields: ["default_sales_channel_id"] });
  const { data: variants } = await query.graph({ entity: "variant", fields: ["id", "manage_inventory", "allow_backorder", "product.status"], filters: { id: ids } }), stock = await getVariantAvailability(query as never, { variant_ids: ids, sales_channel_id: store.default_sales_channel_id! });
  const ready = new Set((variants as any[]).filter((v) => v.product?.status === "published" && (!v.manage_inventory || v.allow_backorder || (stock[v.id]?.availability ?? 0) > 0)).map((v) => v.id));
  for (const a of l.filter((x) => ready.has(x.variant_id))) {
    // Marked first: a second email is worse than a missed one.
    await s.updateStockAlerts({ id: a.id, sent_at: new Date() });
    await sendEmail(container, { to: a.email, template: "back-in-stock", key: `back-in-stock-${a.id}`, resource: a.id, email: backInStockEmail({ name: a.product_title, option: a.option, handle: a.handle }) });
  }
}
export const config = { name: "stock-alerts", schedule: "*/15 * * * *" };
