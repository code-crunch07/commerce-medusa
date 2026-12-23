"use client";
import Link from "next/link";
import { useState } from "react";
import { sized } from "@/lib/format";
import { START, type Ring } from "@/lib/ring";
import type { CardProduct } from "@/lib/types";
import { useStills } from "./ring-pic";
import { from } from "./shared";

/* eslint-disable @next/next/no-img-element */
/** Outlines of the diamond shapes, in a box from -50 to 50. */
type P = [number, number];
const round = (f: (a: number) => P) => Array.from({ length: 16 }, (_, i) => f((i / 16) * 2 * Math.PI)), { sin, cos, sign, abs } = Math;
const OUT: Record<string, P[]> = {
  Round: round((a) => [cos(a) * 40, sin(a) * 40]), Oval: round((a) => [cos(a) * 31, sin(a) * 43]), Cushion: round((a) => { const f = (x: number) => sign(x) * abs(x) ** 0.62 * 37; return [f(cos(a)), f(sin(a))]; }),
  Emerald: [[-18, -43], [18, -43], [31, -30], [31, 30], [18, 43], [-18, 43], [-31, 30], [-31, -30]], Marquise: round((a) => [sign(cos(a)) * 23 * abs(cos(a)) ** 1.5, sin(a) * 46]), Pear: round((a) => { const y = sin(a); return [cos(a) * 31 * (y < 0 ? (1 + y) ** 0.45 : 1), y < 0 ? y * 46 : y * 34]; }),
};
export function Cut({ k }: { k: string }) {
  const o = OUT[k], at = (s: number) => o.map((p) => p.map((v) => (v * s).toFixed(1)).join()).join(" "), steps = k === "Emerald", n = (v: number) => v.toFixed(1);
  return <svg viewBox="-50 -50 100 100" aria-hidden="true">{[1, 0.55, ...(steps ? [0.78] : [])].map((s) => <polygon key={s} points={at(s)} />)}{o.map((p, i) => { const q = o[(i + 1) % o.length]; return <path key={i} d={`M${n(p[0])} ${n(p[1])}L${n(p[0] * 0.55)} ${n(p[1] * 0.55)}${steps || i % 2 ? "" : `L${n(q[0])} ${n(q[1])}`}`} />; })}</svg>;
}
const SHOWN: Ring[] = [{ ...START, style: "Halo", shape: "Oval", col: "Rose", band: "Pave", ct: 1.2 }, { ...START, ct: 1.5 }, { ...START, style: "Three Stone", shape: "Emerald", col: "White", ct: 1.2 }];
export function BuildBanner() {
  const { box, l } = useStills(SHOWN, { yaw: 0.42, pitch: 0.62, zoom: 1.08 }, 420);
  return <section className="x-mk"><div className="x-mt"><h2>Build Your Own Ring</h2><p>Choose the setting, the diamond and the gold. Turn it around, watch the price as you go, and add a few words inside the band.</p><Link className="x-btn" href="/build">Start building</Link></div>
    <div className="x-mr" ref={box}>{SHOWN.map((r, i) => l[i] && <img key={i} src={l[i]} alt={`${r.shape} ${r.style.toLowerCase()} ring in ${r.col.toLowerCase()} gold`} />)}</div></section>;
}
/** One diamond shape opens at a time, on a product with that shape or on a ring drawn with it. */
export function Shapes({ list, ring }: { list: { name: string; say: string; p?: CardProduct }[]; ring: boolean }) {
  const [on, setOn] = useState(Math.min(2, list.length - 1)), { box, l } = useStills(ring ? list.map((x) => ({ ...START, shape: x.name, ct: 1.5 })) : [], { yaw: 0.42, pitch: 0.72, zoom: 1.02 }, 420);
  return <section className="x-cuts x-wrap"><div className="x-hd"><div><h2>Find Your Diamond Shape</h2><p>Same sparkle, very different mood. Open one to see it set in gold.</p></div></div>
    <div className="x-cu" ref={box}>{list.map((x, i) => { const src = ring ? l[i] : x.p?.image && sized(x.p.image, 900); return <div key={x.name} className={i === on ? "x-on" : undefined}><button aria-expanded={i === on} onClick={() => setOn(i)}><Cut k={x.name} /><b>{x.name}</b></button>
      <div className="x-op" inert={i !== on}>{src && <img className={ring ? "x-dr" : undefined} src={src} alt={`${x.name} diamond ring`} loading="lazy" />}<div><p>{x.say}</p>{x.p && <Link className="x-btn" href={`/products/${x.p.handle}`}>{x.p.name}<span>{from(x.p)}</span></Link>}{ring && <Link className={x.p ? "x-lk" : "x-btn"} href={`/build?shape=${x.name}`}>Build your own</Link>}</div></div></div>; })}</div></section>;
}
