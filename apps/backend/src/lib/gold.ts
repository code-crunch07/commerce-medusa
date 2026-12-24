import type { MedusaContainer } from "@medusajs/framework/types";
import { ContainerRegistrationKeys } from "@medusajs/framework/utils";
import { z } from "@medusajs/framework/zod";
import { invalid } from "./fields";
import { valuesOf } from "./integrations";
import { getShop, menus } from "./menus";
import { RING_GST } from "./ring";
import { inOrder, mrpOf, priceChange, rupeePrice, VARIANT } from "./shop-products";

/* Prices that follow the gold rate.
 * A product takes part when its metadata has `gold`. With "keep", the price it had stays and only its gold part moves with the rate. With "parts", the price is worked out from gold, stones and making charges.
 * What each option's price is made of is kept on the option, so the website can show it. */
export const KARATS = ["24", "22", "18", "14", "9"] as const;
export type Karat = (typeof KARATS)[number];
export type Rates = Record<Karat, number>;
export type Saved = { rates: Rates; at: string; show: boolean; history: { rates: Rates; at: string; changed: number }[] };
/** How one product follows the rate. Making is added per gram and as a percent of the gold; stones are in rupees. */
export type Gold = { way: "keep" | "parts"; making_gram: number; making_percent: number; stones: number };
/** Kept on an option: its own weight and stones when they differ, and what its price is made of. */
export type OptionGold = { weight?: number | null; stones?: number | null; karat?: Karat; grams?: number; price?: number; fixed?: number; parts?: { gold: number; stones: number; making: number; other: number; gst: number } };

export const RATE_KEY = "gold";
const rate = (k: Karat) => z.number({ message: `Enter the ${k}K rate as a number.` }).min(100, `The ${k}K rate looks too low. Enter rupees for one gram.`).max(1_000_000, `The ${k}K rate looks too high. Enter rupees for one gram.`).transform((n) => Math.round(n * 100) / 100);
export const RATES = z.object(Object.fromEntries(KARATS.map((k) => [k, rate(k)])) as Record<Karat, ReturnType<typeof rate>>).superRefine((r, c) => { KARATS.slice(1).forEach((k, i) => { if (r[k] >= r[KARATS[i]]) c.addIssue({ code: "custom", message: `The ${k}K rate must be lower than the ${KARATS[i]}K rate.` }); }); });

export async function savedRates(c: MedusaContainer): Promise<Saved | null> { const [m] = await menus(c).listSiteMenus({ key: RATE_KEY }, { take: 1 }); return (m?.settings as unknown as Saved | undefined) ?? null; }
/** The rates typed for the ring builder, to start from. */
export async function ringGold() { const v = await valuesOf("ring"); return v.saved && v.values.gold_18 && v.values.gold_14 ? { "18": Number(v.values.gold_18), "14": Number(v.values.gold_14) } : null; }
export async function onlyJewellery(c: MedusaContainer) { if ((await getShop(c)).type !== "jewellery") throw invalid("Gold rates are for shops that sell jewellery."); }

export async function goldProducts(c: MedusaContainer, ids?: string[]): Promise<any[]> {
  const { data } = await c.resolve(ContainerRegistrationKeys.QUERY).graph({ entity: "product", fields: ["id", "title", "thumbnail", "status", "external_id", "metadata", ...VARIANT.map((f) => `variants.${f}`), "variants.options.value"], filters: (ids ? { id: ids } : {}) as never });
  return (data as any[]).filter((p) => p.external_id !== "CUSTOM-RING").sort((a, b) => a.title.localeCompare(b.title) || a.id.localeCompare(b.id));
}
export const goldOf = (p: any): Gold | null => { const g = p.metadata?.gold; return g?.way === "keep" || g?.way === "parts" ? g : null; };
const karatIn = (s: string): Karat | null => { const l = [...new Set([...s.matchAll(/\b(24|22|18|14|9)\s*(?:k|kt|karat)\b/gi)].map((m) => m[1]))]; return l.length === 1 ? (l[0] as Karat) : null; };
/** "3.1 g" and "3.0 g the pair" are weights. "3-4 g" is not one weight. */
export const gramsIn = (s: unknown) => Number(/^\s*(\d+(?:\.\d+)?)\s*(?:g|gm|gms|gram|grams)?(?=[\s,)]|$)(?!\s*(?:[-–]|to\b|ct|carat|kg|mg|oz|tola))/i.exec(String(s ?? ""))?.[1]) || 0;
const about = (p: any, v: any) => {
  const own = [v.title, ...Object.values(v.metadata?.attributes ?? {}), ...(v.options ?? []).map((o: any) => o.value)].join(" | "), g = (v.metadata?.gold ?? {}) as OptionGold;
  return { karat: karatIn(own) ?? karatIn(String(p.metadata?.jewellery?.purity ?? "")), grams: g.weight || gramsIn(p.metadata?.jewellery?.weight) };
};
const cents = (n: number) => Math.round(n * 100) / 100, GST = 1 + RING_GST / 100;

export type Move = { variant: any; from: number | null; to: number; mrp: number | null; gold: OptionGold };
/** The new price of every option of a product, or what is missing. `was` is the rate that the present prices were made with. */
export function pricesAt(p: any, gold: Gold, rates: Rates, was: Rates): { moves: Move[]; problem: string | null } {
  const moves: Move[] = [];
  for (const v of inOrder(p.variants ?? [])) {
    const { karat, grams } = about(p, v), g = (v.metadata?.gold ?? {}) as OptionGold, now = rupeePrice(v), from = now ? Number(now.amount) : null, old = mrpOf(v), stop = (problem: string) => ({ moves: [], problem });
    if (!karat) return stop("Add the purity, such as 18K, under Jewellery details.");
    if (!grams) return stop("Add the metal weight in grams, such as 3.2 g, under Jewellery details.");
    const metal = grams * rates[karat];
    let stones = 0, making = 0, other = 0;
    if (gold.way === "keep") {
      if (from === null) return stop("Add a price first.");
      // A price that was typed by hand since then is the new starting point.
      other = g.fixed !== undefined && g.price === from && g.grams === grams && g.karat === karat ? g.fixed : cents(from / GST - grams * was[karat]);
      if (other < 0) return stop("The price is lower than its gold is worth at this rate. Open the product to check its weight, or to work the price out from making charges.");
    } else { stones = g.stones ?? gold.stones; making = grams * gold.making_gram + (metal * gold.making_percent) / 100; }
    const to = Math.round((metal + stones + making + other) * GST), [a, b, m, o] = [metal, stones, making, other].map(Math.round);
    const mrp = old === null ? null : from ? Math.max(to, Math.round((old * to) / from)) : Math.max(to, old);
    moves.push({ variant: v, from, to, mrp, gold: { weight: g.weight ?? null, stones: g.stones ?? null, karat, grams, price: to, ...(gold.way === "keep" ? { fixed: other } : {}), parts: { gold: a, stones: b, making: m, other: o, gst: to - a - b - m - o } } });
  }
  return moves.length ? { moves, problem: null } : { moves, problem: "Add an option with a price first." };
}
export const toUpdate = (m: Move) => priceChange({ ...m.variant, metadata: { ...(m.variant.metadata ?? {}), gold: m.gold } }, m.to, m.mrp);
const low = (l: (number | null)[]) => { const x = l.filter((n): n is number => n !== null); return x.length ? Math.min(...x) : null; };
export const row = (p: any) => ({ id: p.id as string, title: p.title as string, thumbnail: (p.thumbnail ?? null) as string | null });
/** Every product that follows the rate, with its price now and at these rates. */
export async function planRates(c: MedusaContainer, rates: Rates, was: Rates) {
  const list = (await goldProducts(c)).filter(goldOf).map((p) => ({ p, ...pricesAt(p, goldOf(p)!, rates, was) }));
  return { updates: list.flatMap((x) => x.moves.filter((m) => m.from !== m.to || JSON.stringify(m.gold) !== JSON.stringify(m.variant.metadata?.gold)).map(toUpdate)),
    items: list.map((x) => ({ ...row(x.p), options: x.moves.length, from: low(x.moves.map((m) => m.from)), to: low(x.moves.map((m) => m.to)), problem: x.problem })) };
}
/** Stops a price typed by hand on a product whose price is worked out from its parts: the next rate would replace it. */
export function checkTyped(p: any, title: string) { if (goldOf(p)?.way === "parts") throw invalid(`The price of ${title} is worked out from the gold rate. Change its making charge or stones under Gold rate on the product page.`); }
