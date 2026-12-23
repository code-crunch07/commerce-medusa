"use client";
import { useEffect, useRef, useState } from "react";
import type { Design } from "@/lib/design";
import { plural, rs } from "@/lib/format";
import { track } from "@/lib/track";
import type { CardProduct } from "@/lib/types";
import { useDesign } from "@/lib/use-design";
import { useShop } from "../shop";

export type Style = Exclude<Design["style"], "classic">;
/** Everything inside is drawn with one of the complete designs. Their CSS (app/style-*.css) only works in here, so it can never change the classic design. */
export const Styled = ({ s, children }: { s: Style; children: React.ReactNode }) => <div className={`xs ${s === "jewel" ? "jw" : "fsn"}`}>{children}</div>;
/** Shows the version that belongs to the shop design in use. */
export function StyleSwitch({ classic, jewel, fashion }: Record<Design["style"], React.ReactNode>) { const { style } = useDesign(); return <>{{ classic, jewel, fashion }[style]}</>; }

export const calm = () => matchMedia("(prefers-reduced-motion:reduce)").matches;
export const from = (p: CardProduct) => (p.lo < p.hi ? `From ${rs(p.lo)}` : rs(p.lo));
export const pieces = (n: number) => plural(n, "piece");
export type Item = { id: string; name: string; price: number; variant: string };
/** Adds several products to the cart, one after another, and says how it went. */
export function useAddAll() {
  const { add, openCart } = useShop(), [busy, setBusy] = useState(false);
  const addAll = async (list: Item[], from: HTMLElement | null) => {
    setBusy(true); const ok: Item[] = []; for (const x of list) if (await add(x.variant)) ok.push(x); setBusy(false);
    if (ok.length) { track("add_to_cart", ok.map(({ id, name, price }) => ({ id, name, price, qty: 1 }))); openCart(from, ok.length === list.length ? (list.length === 1 ? "Added to your cart" : `${list.length} products added to your cart`) : `${ok.length} of ${list.length} products added. The rest could not be added.`); }
  };
  return { addAll, busy };
}
export const itemOf = (p: CardProduct, variant = p.variantId): Item => ({ id: p.id, name: p.name, price: p.lo, variant });
/** Moves on by itself, and waits while the visitor is pointing at it, using it, or looking elsewhere. */
export function useTurns(n: number, ms: number) {
  const [i, setI] = useState(0), box = useRef<HTMLElement>(null);
  useEffect(() => {
    if (n < 2 || calm()) return;
    let t: ReturnType<typeof setTimeout>; const next = () => { if (document.hidden || box.current?.matches(":hover,:focus-within") || scrollY > innerHeight / 2) t = setTimeout(next, 1500); else setI((x) => (x + 1) % n); };
    t = setTimeout(next, ms); return () => clearTimeout(t);
  }, [i, n, ms]);
  return { i, setI, box };
}
/** The size of a piece that comes in sizes. Nobody's size is guessed, so it starts empty. */
export const SizeSelect = ({ p, value, set, bad }: { p: CardProduct; value: string; set: (v: string) => void; bad: boolean }) => p.sizes ? <select className={`x-sel${bad ? " x-bad" : ""}`} aria-label={`Size of ${p.name}`} aria-invalid={bad} value={value} onChange={(e) => set(e.target.value)}><option value="">Choose a size</option>{p.sizes.map(([l, v]) => <option key={v} value={v}>Size {l}</option>)}</select> : null;
export const press = (on: boolean) => ({ type: "button" as const, "aria-pressed": on });
/** Several pieces bought together, each with its own size where it needs one. */
export function useSet(list: CardProduct[]) {
  const { addAll, busy } = useAddAll(), [size, setSize] = useState<Record<string, string>>({}), [ask, setAsk] = useState(false);
  const missing = (p: CardProduct) => !!p.sizes && !p.sizes.some(([, v]) => v === size[p.id]);
  /** True, and shows which sizes are missing, when some still have to be chosen. */
  const check = () => { const no = list.some(missing); setAsk(no); return no; };
  const buy = (el: HTMLElement) => { if (check()) return; void addAll(list.map((p) => itemOf(p, p.sizes ? size[p.id] : p.variantId)), el); };
  return { buy, check, busy, ask: ask && list.some(missing), total: list.reduce((a, p) => a + p.lo, 0), select: (p: CardProduct) => <SizeSelect p={p} value={size[p.id] ?? ""} set={(v) => setSize({ ...size, [p.id]: v })} bad={ask && missing(p)} /> };
}
/** A homepage part that can be hidden under Design. */
export function Part({ k, children }: { k: string; children: React.ReactNode }) { return useDesign().off.split(".").includes(k) ? null : children; }
