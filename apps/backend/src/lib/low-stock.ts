import type { MedusaContainer } from "@medusajs/framework/types";
import { ContainerRegistrationKeys } from "@medusajs/framework/utils";
import { lowStockEmail } from "./emails";
import { valuesOf } from "./integrations";
import { option } from "./order-text";
import { sendEmail, shopEmail } from "./send-email";
import { isTest, listOrders } from "./shop-orders";
import { available, stockIds, stockLeft } from "./shop-products";

export type Low = { id: string; product_id: string; title: string; option: string; sku: string; thumbnail: string | null; left: number; sold: number };
const DAYS = 30;
/** "Running low" means this many or fewer. Set under Integrations, and used on every page. */
export const lowLevel = async () => Number((await valuesOf("low_stock")).values.level) || 5;
/** Options on the website that are sold out or running low, with how many sold in the last 30 days. Only counted stock can run low. */
export async function lowStock(c: MedusaContainer): Promise<{ level: number; counted: number; items: Low[] }> {
  const level = await lowLevel(), { data } = await c.resolve(ContainerRegistrationKeys.QUERY).graph({ entity: "product_variant", fields: ["id", "title", "sku", "product_id", "manage_inventory", "allow_backorder", "product.title", "product.thumbnail", "product.status", "inventory_items.inventory_item_id", "inventory_items.required_quantity"], filters: { manage_inventory: true } });
  const all = (data as any[]).filter((v) => v.product?.status === "published" && !v.allow_backorder), left = await stockLeft(c, stockIds(all)), low = all.map((v) => ({ v, n: available(v, left)! })).filter((x) => x.n <= level), sold = new Map<string, number>();
  if (low.length) for (const o of (await listOrders(c, ["id", "status", "items.variant_id", "items.quantity", "payment_collections.payments.provider_id"], { created_at: { $gte: new Date(Date.now() - DAYS * 86_400_000) } }, 5000)).rows) if (o.status !== "canceled" && !isTest(o)) for (const i of o.items ?? []) sold.set(i.variant_id, (sold.get(i.variant_id) ?? 0) + Number(i.quantity));
  return { level, counted: all.length, items: low.map(({ v, n }) => ({ id: v.id, product_id: v.product_id, title: v.product.title, option: option({ variant_title: v.title }), sku: v.sku ?? "", thumbnail: v.product.thumbnail ?? null, left: n, sold: sold.get(v.id) ?? 0 })).sort((a, b) => a.left - b.left || b.sold - a.sold || a.title.localeCompare(b.title)) };
}
/** Sends the list to the shop. With a key it goes out once only. */
export async function sendLowStock(c: MedusaContainer, key?: string): Promise<{ items: number; sent: boolean }> {
  const { items } = await lowStock(c);
  return { items: items.length, sent: items.length > 0 && (await sendEmail(c, { to: await shopEmail(), template: "low-stock", key, email: lowStockEmail(items) })) };
}
