import { FACETS } from "./kind";
import type { Product } from "./types";

export const RESOLUTIONS: Record<string, RegExp> = { "8K": /\b8k/i, "4K": /\b4k/i, "1080p": /\b1080p/i };
export const inPrice = (p: Product, r: string) => { const [a, b] = r.split("-"); return p.lo >= +a && p.lo <= (+b || 1e9); };
export type Params = Record<string, string | string[] | undefined>;
const MULTI = ["cat", "price", "setup", "res", "off", ...FACETS] as const;
export type Multi = (typeof MULTI)[number];
export type Filters = Record<Multi, string[]> & { sub: string; deal: string; stock: string; /** The discount that counts as a deal */ dealAt: number; sort: string; show: number };

export const one = (v: string | string[] | undefined) => (Array.isArray(v) ? v[0] : v) ?? "";
export function readFilters(g: Params, dealAt: number): Filters {
  const m = (k: Multi) => one(g[k]).split(",").filter(Boolean);
  return { ...(Object.fromEntries(MULTI.map((k) => [k, m(k)])) as Record<Multi, string[]>), dealAt, sub: one(g.sub), deal: one(g.deal), stock: one(g.stock), sort: one(g.sort), show: Math.min(1000, Math.max(24, +one(g.show) || 24)) };
}
const any = (l: string[], t: (v: string) => boolean) => !l.length || l.some(t);
const tests: Record<string, (p: Product, f: Filters) => boolean> = {
  sub: (p, f) => !f.sub || p.type === f.sub, cat: (p, f) => any(f.cat, (c) => p.category === c), price: (p, f) => any(f.price, (v) => inPrice(p, v)),
  setup: (p, f) => any(f.setup, (v) => p.tags.includes(v)), res: (p, f) => any(f.res, (v) => !!RESOLUTIONS[v]?.test(p.fullName)), off: (p, f) => any(f.off, (v) => p.best >= +v),
  ...Object.fromEntries(FACETS.map((k) => [k, (p: Product, f: Filters) => any(f[k], (v) => p.facts[k].includes(v))])),
  deal: (p, f) => !f.deal || p.best >= f.dealAt, stock: (p, f) => !f.stock || !p.soldOut,
};
const SIZES = ["XXS", "XS", "S", "M", "L", "XL", "XXL", "3XL", "4XL", "Free size"];
/** Sizes from small to large, everything else by name. */
export const inOrder = (a: string, b: string) => { const [x, y] = [SIZES.indexOf(a), SIZES.indexOf(b)]; return x >= 0 && y >= 0 ? x - y : x >= 0 ? -1 : y >= 0 ? 1 : a.localeCompare(b, "en", { numeric: true }); };
/** Passes every filter, except the one named: used for the counts beside each option. */
export const passes = (p: Product, f: Filters, except = "") => Object.entries(tests).every(([k, t]) => k === except || t(p, f));
export const SORTS: Record<string, (a: Product, b: Product) => number> = {
  low: (a, b) => a.lo - b.lo, high: (a, b) => b.lo - a.lo, new: (a, b) => b.listed.localeCompare(a.listed), off: (a, b) => b.best - a.best,
};
