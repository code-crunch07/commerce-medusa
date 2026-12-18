import type { MedusaContainer } from "@medusajs/framework/types";
import { ContainerRegistrationKeys } from "@medusajs/framework/utils";
import { z } from "@medusajs/framework/zod";

const query = (c: MedusaContainer) => c.resolve(ContainerRegistrationKeys.QUERY);
export const VARIANT = ["id", "title", "sku", "metadata", "manage_inventory", "allow_backorder", "variant_rank", "price_set.prices.id", "price_set.prices.amount", "price_set.prices.currency_code", "price_set.prices.price_list_id", "price_set.prices.min_quantity", "price_set.prices.max_quantity", "price_set.prices.price_rules.attribute", "price_set.prices.price_rules.value", "price_set.prices.rules_count", "inventory_items.inventory_item_id", "inventory_items.required_quantity"];
/** How many can still be sold, by stock item. */
export async function stockLeft(c: MedusaContainer, ids: string[]) {
  const left = new Map<string, number>();
  if (!ids.length) return left;
  const { data } = await query(c).graph({ entity: "inventory_level", fields: ["inventory_item_id", "stocked_quantity", "reserved_quantity"], filters: { inventory_item_id: ids } });
  for (const l of data as any[]) left.set(l.inventory_item_id, (left.get(l.inventory_item_id) ?? 0) + Number(l.stocked_quantity) - Number(l.reserved_quantity));
  return left;
}
export const stockIds = (variants: any[]): string[] => [...new Set(variants.filter((v) => v.manage_inventory).flatMap((v) => (v.inventory_items ?? []).map((i: any) => i.inventory_item_id as string)))];
/** Null means the stock is not counted, so it can always be bought. Same rule as the website. */
export const available = (v: any, left: Map<string, number>): number | null => (!v.manage_inventory || v.allow_backorder ? null : Math.max(0, Math.min(...((v.inventory_items ?? []).length ? v.inventory_items.map((i: any) => Math.floor((left.get(i.inventory_item_id) ?? 0) / (i.required_quantity || 1))) : [0]))));
/** The plain rupee price, not one that belongs to a price list, a quantity or a rule. */
export const rupeePrice = (v: any) => (v.price_set?.prices ?? []).find((p: any) => p.currency_code === "inr" && !p.price_list_id && !p.min_quantity && !p.rules_count);
export const mrpOf = (v: any): number | null => Number(v.metadata?.mrp) || null;
/** Products where at least one option is sold out. */
export async function soldOutIds(c: MedusaContainer): Promise<string[]> {
  const { data } = await query(c).graph({ entity: "product_variant", fields: ["product_id", "manage_inventory", "allow_backorder", "inventory_items.inventory_item_id", "inventory_items.required_quantity"], filters: { manage_inventory: true } });
  const left = await stockLeft(c, stockIds(data));
  return [...new Set((data as any[]).filter((v) => available(v, left) === 0).map((v) => v.product_id as string))];
}
/** A rupee amount typed in the admin. */
export const amount = (name: string) => z.number({ message: `Enter ${name} as a number.` }).positive(`${name[0].toUpperCase()}${name.slice(1)} must be more than 0.`).max(10_000_000, `Check ${name}. It is very high.`).refine((n) => Math.abs(n * 100 - Math.round(n * 100)) < 1e-6, `Use at most 2 decimals for ${name}.`);

/** The same order as on the website. */
export const inOrder = (variants: any[]): any[] => { const place = (v: any) => Number(String(v.metadata?.key ?? "").split("-").pop()) || 0; return [...variants].sort((a, b) => place(a) - place(b) || (a.variant_rank ?? 0) - (b.variant_rank ?? 0) || a.id.localeCompare(b.id)); };
/** The change that gives an option this price and MRP. Prices left out would be deleted, so the others go along unchanged. */
export const priceChange = (v: any, price: number, mrp: number | null) => {
  const now = rupeePrice(v);
  return { id: v.id as string, metadata: { ...(v.metadata ?? {}), mrp }, prices: [...(v.price_set?.prices ?? []).filter((p: any) => p.id !== now?.id && !p.price_list_id).map((p: any) => ({ id: p.id, amount: Number(p.amount), currency_code: p.currency_code, min_quantity: p.min_quantity, max_quantity: p.max_quantity, rules: Object.fromEntries((p.price_rules ?? []).map((r: any) => [r.attribute, r.value])) })), { ...(now ? { id: now.id } : {}), amount: price, currency_code: "inr" }] };
};
/** Products shown as "Bought together" on the website, kept on the product itself. */
export const TOGETHER = 3;
export const togetherOf = (p: any): string[] => (Array.isArray(p.metadata?.goes_with) ? p.metadata.goes_with.filter((x: unknown) => typeof x === "string") : []);
