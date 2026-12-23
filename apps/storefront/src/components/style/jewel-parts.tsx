"use client";
import Link from "next/link";
import { useMemo, useRef, useState } from "react";
import { rs, sized } from "@/lib/format";
import type { CardProduct } from "@/lib/types";
import { Icon, Photo } from "../ui";
import { Piece } from "./card";
import { calm, from, pieces, press, useSet, useTurns } from "./shared";

/* eslint-disable @next/next/no-img-element */
export type Opening = { id: string; label: string; title: string; text: string; href: string; link: string; image: string; mobile?: string | null };
/** Full-screen opening. One line per slide shows how long it stays, and changes slide when pressed. */
export function Hero({ slides }: { slides: Opening[] }) {
  const n = slides.length, { i, setI, box } = useTurns(n, 6500), was = useRef(-1), last = useRef(0);
  if (last.current !== i) { was.current = last.current; last.current = i; }
  return <section className={`x-hero x-over${i === 0 ? " x-lt1" : ""}`} ref={box} aria-label="Collections">
    {slides.map((s, j) => { const H = j ? "h2" : "h1"; return <div key={s.id} className={`x-slb x-sl ${["x-s-a", "x-s-b", "x-s-c"][j % 3]}${j === i ? " x-on" : j === was.current ? " x-was" : ""}`} inert={j !== i}>
      <img src={sized(s.image, 1900)} alt="" fetchPriority={j ? undefined : "high"} loading={j ? "lazy" : "eager"} /><div><H>{s.title}</H>{s.text && <p>{s.text}</p>}<Link className={`x-btn${j % 3 ? "" : " x-lt"}`} href={s.href}>{s.link}</Link></div></div>; })}
    {n > 1 && <div className="x-pickr" style={{ gridTemplateColumns: `repeat(${n},1fr)` }}>{slides.map((s, j) => <button key={s.id} {...press(i === j)} onClick={() => setI(j)}>{s.label}</button>)}</div>}
  </section>;
}
const Arrow = ({ d, label, go }: { d: number; label: string; go: () => void }) => <button type="button" aria-label={label} onClick={go}><Icon n={d < 0 ? "left" : "right"} /></button>;
/** One product per place on the body. Flick through each, leave some out, and buy the rest together. */
export function SetBuilder({ slots }: { slots: { name: string; list: CardProduct[] }[] }) {
  const [at, setAt] = useState(slots.map(() => 0)), [on, setOn] = useState(slots.map(() => true)), now = slots.map((s, j) => s.list[at[j]]), chosen = now.filter((_, j) => on[j]), set = useSet(chosen);
  const step = (j: number, d: number) => setAt(at.map((x, k) => (k === j ? (x + d + slots[j].list.length) % slots[j].list.length : x)));
  return <><div className="x-fit" style={{ gridTemplateColumns: `repeat(${slots.length},1fr)` }}>{slots.map((s, j) => { const p = now[j]; return <div key={s.name} className={on[j] ? undefined : "x-no"}>
    <div className="x-fx"><img key={p.id} src={sized((p.image2 ?? p.image)!, 640)} alt={p.name} loading="lazy" />{s.list.length > 1 && <div className="x-ar"><Arrow d={-1} label={`Previous: ${s.name}`} go={() => step(j, -1)} /><Arrow d={1} label={`Next: ${s.name}`} go={() => step(j, 1)} /></div>}</div>
    <label><input type="checkbox" checked={on[j]} onChange={(e) => setOn(on.map((x, k) => (k === j ? e.target.checked : x)))} />{p.name}<span>{from(p)}</span></label>{on[j] && set.select(p)}</div>; })}</div>
    <div className="x-sum"><output><span className="x-fig">{rs(set.total)}</span><small>{set.ask ? "Choose your sizes first" : pieces(chosen.length)}</small></output><button className="x-btn x-lt" disabled={!chosen.length || set.busy} onClick={(e) => set.buy(e.currentTarget)}>{!chosen.length ? "Pick at least one piece" : set.busy ? "Adding…" : "Add the set to cart"}</button></div></>;
}
export const See = ({ worn, set }: { worn: boolean; set: (v: boolean) => void }) => <div className="x-see" role="group" aria-label="Photos"><button {...press(!worn)} onClick={() => set(false)}>The piece</button><button {...press(worn)} onClick={() => set(true)}>Being worn</button></div>;
export function Loved({ title, list }: { title: string; list: CardProduct[] }) {
  const [worn, setWorn] = useState(false), rail = useRef<HTMLDivElement>(null), move = (d: number) => rail.current?.scrollBy({ left: d * innerWidth * 0.7, behavior: calm() ? "auto" : "smooth" });
  return <section className="x-lov"><div className="x-wrap x-hd"><h2>{title}</h2><div className="x-tools">{list.some((p) => p.image2) && <See worn={worn} set={setWorn} />}<div className="x-arr"><Arrow d={-1} label="Back" go={() => move(-1)} /><Arrow d={1} label="Next" go={() => move(1)} /></div></div></div>
    <div className={`x-rail${worn ? " x-model" : ""}`} ref={rail}>{list.map((p) => <Piece key={p.id} s="jewel" p={p} />)}</div></section>;
}
export type Moment = { name: string; text: string; list: CardProduct[] };
export function Gifts({ title, moments }: { title: string; moments: Moment[] }) {
  const [i, setI] = useState(0), m = moments[i], p = m.list[0];
  return <section className="x-gift"><Link className="x-gp x-shade" href={`/products/${p.handle}`}><img key={p.id} src={sized((p.image2 ?? p.image)!, 1200)} alt="" loading="lazy" /><span>{p.name}<small>{from(p)}</small></span></Link>
    <div className="x-gr"><h2>{title}</h2><div className="x-who" role="group" aria-label={title}>{moments.map((x, j) => <button key={x.name} {...press(i === j)} onClick={() => setI(j)}>{x.name}</button>)}</div><p className="x-gt" role="status">{m.text}</p><div className="x-grid x-g3 x-gg">{m.list.slice(1, 4).map((x) => <Piece key={x.id} s="jewel" p={x} />)}</div></div></section>;
}
/** Every product, cheapest first. The slider shows the four that come closest to the budget. */
export function Budget({ list }: { list: CardProduct[] }) {
  const step = list.at(-1)!.lo > 50000 ? 5000 : 500, lo = Math.ceil(list[0].lo / step) * step, hi = Math.ceil(list.at(-1)!.lo / step) * step, [v, setV] = useState(Math.round((lo + (hi - lo) * 0.35) / step) * step);
  const fit = useMemo(() => list.filter((p) => p.lo <= v), [list, v]);
  return <section className="x-bud"><div className="x-wrap"><div className="x-top2"><h2>What Would You Like To Spend?</h2><output>{rs(v)}</output><p>{pieces(fit.length)} within reach. Here are the closest.</p>
    <input type="range" min={lo} max={hi} step={step} value={v} aria-label="Your budget" aria-valuetext={rs(v)} style={{ "--p": `${((v - lo) / (hi - lo)) * 100}%` } as React.CSSProperties} onChange={(e) => setV(+e.target.value)} /></div>
    <div className="x-grid">{fit.slice(-4).reverse().map((p) => <Piece key={p.id} s="jewel" p={p} />)}</div></div></section>;
}
export const Tile = ({ c, k }: { c: { handle: string; short: string; n: number; image: string | null }; k: string }) => <Link className={`x-shade ${k}`} href={`/categories/${c.handle}`}><Photo src={c.image && sized(c.image, 1000)} /><b>{c.short}<small>{pieces(c.n)}</small></b></Link>;
