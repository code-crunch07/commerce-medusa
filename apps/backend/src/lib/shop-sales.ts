import type { MedusaContainer } from "@medusajs/framework/types";
import { ContainerRegistrationKeys } from "@medusajs/framework/utils";
import { covered, stateOf } from "./shop-offers";
import { rupeePrice } from "./shop-products";

const query = (c: MedusaContainer) => c.resolve(ContainerRegistrationKeys.QUERY);
const PRICE = ["price_set.prices.amount", "price_set.prices.currency_code", "price_set.prices.price_list_id", "price_set.prices.min_quantity", "price_set.prices.rules_count"];
/** Sale prices for every option covered, in whole rupees. */
export async function salePrices(c: MedusaContainer, b: { percent: number; scope: string; category_id: string | null; product_ids: string[] }) {
  const part = await covered(c, b), filters = part?.categories ? { categories: { id: part.categories } } : part?.products ? { id: part.products } : {};
  const { data } = await query(c).graph({ entity: "product", fields: ["id", "title", "thumbnail", "status", "variants.id", ...PRICE.map((f) => `variants.${f}`)], filters: filters as never });
  const prices: { variant_id: string; amount: number; currency_code: string }[] = [], products: { id: string; title: string; thumbnail: string | null; from: number; to: number }[] = [], mine = new Set<string>();
  let skipped = 0;
  for (const p of data as any[]) {
    let low: { from: number; to: number } | null = null;
    for (const v of p.variants ?? []) {
      const from = Number(rupeePrice(v)?.amount), to = Math.max(1, Math.round(from * (1 - b.percent / 100)));
      if (!(from > 0) || to >= from) { skipped++; continue; }
      prices.push({ variant_id: v.id, amount: to, currency_code: "inr" });
      if (!low || to < low.to) low = { from, to };
    }
    if (low) products.push({ id: p.id, title: p.title, thumbnail: p.thumbnail, ...low });
  }
  for (const p of products) mine.add(p.id);
  const { data: lists } = await query(c).graph({ entity: "price_list", fields: ["id", "status", "starts_at", "ends_at", "prices.price_set.variant.product_id"], filters: { status: "active" } as never }), others = (lists as any[]).filter((l) => ["live", "scheduled"].includes(stateOf({ on: true, starts: l.starts_at, ends: l.ends_at })));
  return { prices, products, skipped, clash: new Set(others.flatMap((l) => (l.prices ?? []).map((x: any) => x.price_set?.variant?.product_id)).filter((id) => mine.has(id))).size };
}
/** Price lists in plain words, newest first. */
export async function sales(c: MedusaContainer, filters: object = {}) {
  const { data } = await query(c).graph({ entity: "price_list", fields: ["id", "title", "type", "status", "starts_at", "ends_at", "rules_count", "created_at", "prices.amount", "prices.currency_code", "prices.price_set.variant.id", "prices.price_set.variant.product_id"], filters: filters as never, pagination: { skip: 0, take: 200, order: { created_at: "DESC" } } }), rows = data as any[];
  const ids = [...new Set(rows.flatMap((l) => (l.prices ?? []).map((p: any) => p.price_set?.variant?.id)).filter(Boolean))] as string[];
  const normal = new Map(ids.length ? ((await query(c).graph({ entity: "product_variant", fields: ["id", ...PRICE], filters: { id: ids } })).data as any[]).map((v) => [v.id, Number(rupeePrice(v)?.amount)]) : []);
  return rows.map((l) => {
    const prices = (l.prices ?? []).filter((p: any) => p.currency_code === "inr" && p.price_set?.variant), cuts = prices.map((p: any) => { const n = normal.get(p.price_set.variant.id) ?? 0; return n > 0 ? Math.round((1 - Number(p.amount) / n) * 100) : 0; }) as number[];
    return {
      id: l.id as string, title: l.title as string, sale: l.type === "sale", special: Number(l.rules_count) > 0, products: new Set(prices.map((p: any) => p.price_set.variant.product_id)).size, options: prices.length, low: cuts.length ? Math.min(...cuts) : 0, high: cuts.length ? Math.max(...cuts) : 0,
      starts: l.starts_at ?? null, ends: l.ends_at ?? null, state: stateOf({ on: l.status === "active", starts: l.starts_at, ends: l.ends_at }),
    };
  });
}
