import type { AuthenticatedMedusaRequest, MedusaResponse } from "@medusajs/framework/http";
import { ContainerRegistrationKeys } from "@medusajs/framework/utils";
import { z } from "@medusajs/framework/zod";
import { read } from "../../../lib/fields";
import { lowLevel } from "../../../lib/low-stock";
import { available, stockIds } from "../../../lib/shop-products";
import { setStock } from "../../../lib/shop-stock";

const LIMIT = 25;
/** Every option of every product, counted or not. */
export async function GET(req: AuthenticatedMedusaRequest, res: MedusaResponse) {
  const { status = "", q = "", offset = "0" } = req.query as Record<string, string>, skip = Math.max(0, Math.floor(Number(offset)) || 0), words = String(q).toLowerCase().slice(0, 100).split(/\s+/).filter(Boolean);
  const LOW = await lowLevel(), query = req.scope.resolve(ContainerRegistrationKeys.QUERY);
  const { data } = await query.graph({ entity: "product_variant", fields: ["id", "title", "sku", "metadata", "product_id", "manage_inventory", "allow_backorder", "product.title", "product.thumbnail", "product.status", "inventory_items.inventory_item_id", "inventory_items.required_quantity"] });
  const ids = stockIds(data), { data: levels } = ids.length ? await query.graph({ entity: "inventory_level", fields: ["inventory_item_id", "stocked_quantity", "reserved_quantity"], filters: { inventory_item_id: ids } }) : { data: [] as any[] };
  const shelf = new Map<string, number>(), kept = new Map<string, number>(), left = new Map<string, number>(), add = (m: Map<string, number>, k: string, n: number) => m.set(k, (m.get(k) ?? 0) + n);
  for (const l of levels as any[]) { add(shelf, l.inventory_item_id, Number(l.stocked_quantity)); add(kept, l.inventory_item_id, Number(l.reserved_quantity)); add(left, l.inventory_item_id, Number(l.stocked_quantity) - Number(l.reserved_quantity)); }
  const place = (v: any) => Number(String(v.metadata?.key ?? "").split("-").pop()) || 0;
  const all = (data as any[]).filter((v) => v.product).map((v) => { const item = v.inventory_items?.[0]?.inventory_item_id, n = available(v, left), counted = n !== null; return { id: v.id, product_id: v.product_id, title: v.product.title, option: v.title === "Default" ? "" : v.title, sku: v.sku, thumbnail: v.product.thumbnail, hidden: v.product.status !== "published", shelf: counted ? shelf.get(item) ?? 0 : null, kept: counted ? kept.get(item) ?? 0 : 0, left: n, low: n !== null && n <= LOW, place: place(v) }; })
    .filter((v) => (status === "sold_out" ? v.left === 0 : status === "low" ? v.left !== null && v.left > 0 && v.left <= LOW : status === "counted" ? v.left !== null : true))
    .filter((v) => { const t = `${v.title} ${v.option} ${v.sku ?? ""}`.toLowerCase(); return words.every((w) => t.includes(w)); })
    .sort((a, b) => a.title.localeCompare(b.title) || a.product_id.localeCompare(b.product_id) || a.place - b.place);
  res.json({ count: all.length, offset: skip, limit: LIMIT, stock: all.slice(skip, skip + LIMIT) });
}
const BODY = z.object({ id: z.string(), quantity: z.number({ message: "Enter the stock as a whole number." }).int("Enter the stock as a whole number.").min(0, "Stock cannot be less than 0.").max(1_000_000, "Check the stock. It is very high.").nullable() });
export async function POST(req: AuthenticatedMedusaRequest, res: MedusaResponse) {
  const { id, quantity } = read(BODY, req.body);
  await setStock(req.scope, [{ variant_id: id, quantity }]);
  res.json({ ok: true });
}
