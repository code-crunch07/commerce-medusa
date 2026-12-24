import { FACETS, type FacetKey } from "./kind";
import "server-only";
import { cache } from "react";
import content from "./content.json";
import type { CardProduct, Category, Collection, Product, Variant } from "./types";

const URL_ = process.env.MEDUSA_URL || process.env.NEXT_PUBLIC_MEDUSA_URL!;
/** Small pages, because Next.js does not cache responses over 2 MB. */
const SIZE = 50;
const FRESH_MS = 30_000;

export async function store<T>(path: string, seconds = 60): Promise<T> {
  const ask = () => fetch(URL_ + path, { headers: { "x-publishable-api-key": process.env.NEXT_PUBLIC_MEDUSA_KEY! }, next: { revalidate: seconds } });
  // One more try after a short wait: a single lost connection must not cost the customer the page.
  let r = await ask().catch(() => null);
  if (!r || r.status >= 502) { await new Promise((ok) => setTimeout(ok, 400)); r = await ask(); }
  if (!r.ok) throw new Error(`Medusa ${r.status} for ${path.split("?")[0]}`);
  return r.json();
}

const last = ((globalThis as unknown as { __etzinLast?: Map<string, unknown> }).__etzinLast ??= new Map());
/** For small lists that whole pages depend on: if the shop server cannot be reached, the last good copy is used. */
export const kept = <T>(path: string, seconds = 20): Promise<T> => store<T>(path, seconds).then(
  (r) => { last.set(path, r); return r; },
  (e) => { if (!last.has(path)) throw e; console.error(`Using the last copy of ${path}:`, e.message); return last.get(path) as T; });

const FIELDS = "*variants.calculated_price,+variants.metadata,+metadata,*categories,*tags,+external_id,+variants.inventory_quantity,+variants.manage_inventory,+variants.allow_backorder";

/* eslint-disable @typescript-eslint/no-explicit-any */
/** Photos uploaded in the admin, and the free Unsplash photos of the sample shops. */
const OURS = /\/static\/|^https:\/\/images\.unsplash\.com\//;
type Ratings = Map<string, { average: number; count: number }>;
/** Details typed in the admin on the product page: jewellery first, then clothes. */
const DETAILS: [string, string][] = [["metal", "Metal"], ["purity", "Purity"], ["weight", "Metal weight"], ["stone", "Stone"], ["stone_weight", "Stone weight"], ["certificate", "Hallmark or certificate"],
  ["fabric", "Fabric"], ["fit", "Fit"], ["pattern", "Pattern"], ["sleeves", "Sleeves"], ["length", "Length"], ["care", "Care"], ["origin", "Country of origin"]];
type GoldRate = { rates: Record<string, number>; at: string } | null;
/** What a price is made of, for a piece that follows the gold rate. Left out when it no longer adds up, or when the shop does not show it. */
function madeOf(v: any, price: number, rate: GoldRate): Pick<Variant, "parts" | "gold"> {
  const g = v.metadata?.gold, x = g?.parts; if (!rate || !x || g.price !== price || Math.abs(x.gold - g.grams * rate.rates[g.karat]) > 1) return {};
  const parts = ([["Gold", x.gold], ["Stones", x.stones], ["Making", x.making], ["Stones and making", x.other], ["GST", x.gst]] as [string, number][]).filter(([, n]) => n > 0);
  return { parts, gold: `${g.grams} g of ${g.karat}K gold at ₹${rate.rates[g.karat].toLocaleString("en-IN")} a gram, the rate of ${new Date(rate.at).toLocaleDateString("en-IN", { day: "numeric", month: "long", timeZone: "Asia/Kolkata" })}.` };
}
function toProduct(p: any, ratings: Ratings, shop: string, rate: GoldRate): Product | null {
  const m = p.metadata ?? {};
  const n = (v: any) => Number(String(v.metadata?.key ?? "").split("-").pop()) || 0;
  const raw = [...(p.variants ?? [])].filter((v) => v.calculated_price?.calculated_amount != null).sort((a, b) => n(a) - n(b));
  if (!raw.length) return null;
  const variants: Variant[] = raw.map((v) => {
    const price = v.calculated_price.calculated_amount as number;
    const saved = v.metadata?.attributes ?? Object.fromEntries((v.options ?? []).filter((o: any) => o.value !== "Default").map((o: any) => [o.option?.title, o.value]));
    // Jewellery and clothes: the metal or colour comes first, then the size.
    const attrs: Record<string, string> = m.jewellery || m.fashion ? Object.fromEntries(Object.entries<string>(saved).sort(([a], [b]) => +/size$/i.test(a) - +/size$/i.test(b))) : saved;
    return {
      ...(m.gold ? madeOf(v, price, rate) : {}), id: v.id, price, attrs, image: v.metadata?.image ?? null,
      mrp: Math.max(Number(v.metadata?.mrp) || 0, v.calculated_price.original_amount ?? 0, price),
      soldOut: !!v.manage_inventory && !v.allow_backorder && (v.inventory_quantity ?? 0) < 1,
    };
  });
  const di = Math.max(0, raw.findIndex((v) => v.metadata?.is_default));
  const d = variants[di], prices = variants.map((v) => v.price), lo = Math.min(...prices), hi = Math.max(...prices);
  const pct = (v: Variant) => (v.mrp > v.price ? Math.round((1 - v.price / v.mrp) * 100) : 0);
  const top = p.categories?.find((c: any) => !c.parent_category_id), sub = top && p.categories.find((c: any) => c.parent_category_id === top.id);
  const images = [...(p.images ?? [])].sort((a, b) => (a.rank ?? 0) - (b.rank ?? 0)).map((i) => i.url as string);
  // Products without our own photo show "Photo coming soon" rather than an unchecked one.
  const image = p.thumbnail && p.external_id && !OURS.test(p.thumbnail) ? null : p.thumbnail || null;
  const type = sub?.name ?? top?.name ?? "", fullName = m.full_name || p.title, brand = m.brand || shop;
  // Metal, colour and so on can be a choice on the product, or one fixed detail. A size that is sold out is not offered in the filters.
  const typed = m.jewellery ?? m.fashion ?? {}, made = !!(m.jewellery ?? m.fashion);
  const facts = Object.fromEntries(FACETS.map((k) => {
    const name = k[0].toUpperCase() + k.slice(1), picks = [...new Set(variants.filter((v) => k !== "size" || !v.soldOut).map((v) => v.attrs[name]).filter(Boolean))];
    return [k, picks.length ? picks : String(typed[k] ?? "").split(/\s*,\s*/).filter(Boolean)];
  })) as Product["facts"];
  const details = made ? DETAILS.flatMap(([k, t]): [string, string][] => { const v = k in facts ? facts[k as FacetKey].join(", ") : typed[k]; return v ? [[t, String(v)]] : []; }) : [];
  const sizeChart = String(typed.size_chart ?? "").split("\n").map((l) => l.split(",").map((x) => x.trim())).filter((r) => r.length > 1);
  const sizeOf = made ? Object.keys(d.attrs).find((k) => /size$/i.test(k)) : undefined, same = (v: Variant) => Object.entries(v.attrs).every(([k, x]) => k === sizeOf || x === d.attrs[k]);
  const sizes = sizeOf ? variants.filter((v) => !v.soldOut && v.attrs[sizeOf] && same(v)).map((v): [string, string] => [v.attrs[sizeOf], v.id]) : undefined;
  const text = `${p.title} ${fullName} ${type} ${brand} ${details.map((d) => d[1]).join(" ")} ${made ? facts.colour.join(" ") : ""}`.trim().toLowerCase();
  return {
    id: p.external_id || p.id, pid: p.id, handle: p.handle, name: p.title, image, image2: image ? images[1] ?? null : null,
    badges: m.badges?.length ? m.badges : type ? [type] : [], lo, hi, mrp: d.mrp, off: lo === hi ? pct(d) : 0, best: Math.max(...variants.map(pct)),
    isNew: !!m.is_new, soldOut: variants.every((v) => v.soldOut), options: variants.length, variantId: d.id, ...(sizes ? { sizes } : {}), rating: ratings.get(p.id) ?? null,
    fullName, description: p.description ?? "", category: top?.handle ?? "", categoryName: top?.name ?? "", type, typeHandle: sub?.handle ?? "", collection: p.collection_id ?? null, brand,
    rank: Number(m.best_seller_rank) || 0, trending: !!m.trending, listed: m.listed_on || String(p.created_at).slice(0, 10), tags: (p.tags ?? []).map((t: any) => t.value),
    worksWith: m.works_with ?? [], inBox: m.in_the_box ?? [], specs: [...details, ...(m.specs ?? [])], facts, sizeChart, certificate: typed.certificate ?? "", goesWith: Array.isArray(m.goes_with) ? m.goes_with : [], highlights: m.highlights ?? [], warranty: m.warranty ?? "", amazon: m.amazon_url ?? "",
    images: image ? images : [], variants, defaultIndex: di, text, words: [...new Set(text.split(/[^a-z0-9.]+/))],
  };
}

export type Catalogue = { products: Product[]; byId: Map<string, Product>; categories: Category[]; collections: Collection[] };
const mem = globalThis as unknown as { __etzin?: { at: number; data?: Catalogue; loading?: Promise<Catalogue> } };

async function load(): Promise<Catalogue> {
  const { regions } = await store<{ regions: any[] }>("/store/regions?fields=id,currency_code");
  const region = regions.find((r) => r.currency_code === "inr") ?? regions[0];
  const { menus, gold } = await store<{ menus: { shop: { name: string } }; gold?: GoldRate }>("/store/menus", 20);
  const page = (o: number) => store<{ products: any[]; count: number }>(`/store/products?region_id=${region.id}&limit=${SIZE}&offset=${o}&order=external_id&fields=${FIELDS}`);
  // The shop must open even when reviews cannot be read.
  const { ratings: rated } = await store<{ ratings: { product_id: string; average: number; count: number }[] }>("/store/reviews/summary", 20).catch(() => ({ ratings: [] }));
  const ratings: Ratings = new Map(rated.map((r) => [r.product_id, { average: r.average, count: r.count }]));
  const first = await page(0);
  const rest = await Promise.all(Array.from({ length: Math.ceil(first.count / SIZE) - 1 }, (_, i) => page((i + 1) * SIZE)));
  const products = [first, ...rest].flatMap((r) => r.products).filter((p) => p.external_id !== "CUSTOM-RING").map((p) => toProduct(p, ratings, menus.shop.name, gold ?? null)).filter((p): p is Product => !!p);
  const { product_categories } = await store<{ product_categories: any[] }>("/store/product-categories?limit=200&fields=name,handle,description,parent_category_id,rank");
  // The shop must open even when collections cannot be read.
  const { collections: groups } = await store<{ collections: any[] }>("/store/collections?limit=200&fields=id,title,handle,metadata").catch(() => ({ collections: [] as any[] }));
  const collections = groups.filter((c) => !c.metadata?.hidden).map((c) => ({ id: c.id, handle: c.handle, name: c.title, description: String(c.metadata?.about ?? "") }));
  const categories = product_categories.filter((c) => !c.parent_category_id).sort((a, b) => a.rank - b.rank)
    .map((c) => ({ handle: c.handle, name: c.name, description: c.description ?? "", short: (content.short as Record<string, string>)[c.handle] ?? c.name }));
  return { products, byId: new Map(products.map((p) => [p.id, p])), categories, collections };
}

/** The whole catalogue, at most a minute old. If Medusa is briefly unreachable, the last good copy is used. */
export const getCatalogue = cache(async (): Promise<Catalogue> => {
  const m = (mem.__etzin ??= { at: 0 });
  if (m.data && Date.now() - m.at < FRESH_MS) return m.data;
  m.loading ??= load()
    .then((data) => { m.data = data; m.at = Date.now(); return data; })
    .catch((e) => { if (!m.data) throw e; console.error("Using the last catalogue copy:", e.message); m.at = Date.now() - FRESH_MS + 10_000; return m.data; })
    .finally(() => { m.loading = undefined; });
  return m.data ?? m.loading; // refresh in the background once we have a copy
});

export const byRank = (a: Product, b: Product) => (a.rank || 99) - (b.rank || 99) || +b.trending - +a.trending || +!a.image - +!b.image;
export const sellable = (p: Product) => !p.soldOut && !!p.image;
export const toCard = (p: Product): CardProduct => ({
  id: p.id, pid: p.pid, handle: p.handle, name: p.name, image: p.image, image2: p.image2, badges: p.badges, lo: p.lo, hi: p.hi, mrp: p.mrp,
  off: p.off, best: p.best, isNew: p.isNew, soldOut: p.soldOut, options: p.options, variantId: p.variantId, ...(p.sizes ? { sizes: p.sizes } : {}), rating: p.rating,
});
export const typesIn = (products: Product[]) => {
  const m = new Map<string, number>();
  for (const p of products) if (p.type) m.set(p.type, (m.get(p.type) || 0) + 1);
  return [...m].sort((a, b) => b[1] - a[1]);
};
export const typeThumb = (products: Product[], category: string, type: string) =>
  products.filter((p) => p.category === category && p.type === type && p.image).sort(byRank)[0];
