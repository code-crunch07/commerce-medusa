"use client";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { qs } from "@/lib/format";
import type { CardProduct } from "@/lib/types";
import { Card, PriceLine } from "./card";
import { useShop } from "./shop";
import { Icon, Photo } from "./ui";

export type Slide = { id: string; label: string; tone: string; title: string; text: string; points: string[]; href: string; link: string; images: { src: string | null; alt: string }[]; p?: CardProduct; banner?: { mobile: string | null; overlay: "none" | "left" | "center"; ink: "dark" | "light" } };
const SHOW_MS = 6500;
const two = (n: number) => String(n).padStart(2, "0");

/** A slide that is one picture filling the whole slide, with or without words on top. */
function Banner({ s, first, heading: H }: { s: Slide; first: boolean; heading: "h1" | "h2" }) {
  const b = s.banner!, img = s.images[0];
  return <Link className={`hzb ${b.overlay} ${b.ink}${b.mobile ? " tall" : ""}`} href={s.href} aria-label={b.overlay === "none" ? `${s.title}. ${s.link}` : undefined}>
    {/* eslint-disable-next-line @next/next/no-img-element */}
    <picture>{b.mobile && <source media="(max-width:720px)" srcSet={b.mobile} />}<img src={img.src!} alt={b.overlay === "none" ? "" : img.alt} loading={first ? "eager" : "lazy"} fetchPriority={first ? "high" : undefined} /></picture>
    {b.overlay === "none" ? <H className="vh">{s.title}</H> : <div className="w"><div className="hzbt"><H className="hzh">{s.title}</H>{s.text && <p>{s.text}</p>}<span className="btn">{s.link}</span></div></div>}
  </Link>;
}

/** Large homepage slider. It moves on by itself, and stops while someone is pointing at it, using it, or has paused it. */
export function Slider({ slides }: { slides: Slide[] }) {
  const { add, toast } = useShop(), [i, setI] = useState(0), [paused, setPaused] = useState(false), [held, setHeld] = useState(false), from = useRef<[number, number] | null>(null);
  const n = slides.length, step = (d: number) => setI((x) => (x + d + n) % n), run = !paused && !held && n > 1;
  useEffect(() => { if (matchMedia("(prefers-reduced-motion:reduce)").matches) setPaused(true); }, []);
  useEffect(() => { if (!run) return; const t = setInterval(() => { if (!document.hidden) setI((x) => (x + 1) % n); }, SHOW_MS); return () => clearInterval(t); }, [i, run, n]);
  return <section className="hz" aria-roledescription="carousel" aria-label="Featured" data-run={run || undefined}
    onKeyDown={(e) => { if (n < 2 || (e.target as HTMLElement).matches("input,textarea,select")) return; if (e.key === "ArrowRight") { e.preventDefault(); step(1); } if (e.key === "ArrowLeft") { e.preventDefault(); step(-1); } }}
    onMouseEnter={() => setHeld(true)} onMouseLeave={() => setHeld(false)} onFocus={(e) => { if (e.target.matches(":focus-visible")) setHeld(true); }} onBlur={(e) => { if (!e.currentTarget.contains(e.relatedTarget)) setHeld(false); }}
    onTouchStart={(e) => { from.current = [e.touches[0].clientX, e.touches[0].clientY]; }} onTouchEnd={(e) => { if (!from.current) return; const x = e.changedTouches[0].clientX - from.current[0], y = e.changedTouches[0].clientY - from.current[1]; from.current = null; if (Math.abs(x) > 50 && Math.abs(x) > Math.abs(y) * 1.5) step(x < 0 ? 1 : -1); }}>
    <div className="hzw">
    <div className="hzs">{slides.map((s, j) => { const H = j ? "h2" : "h1", one = s.p && s.p.options < 2; return <div key={s.id} className={`hz1 ${s.banner ? "ban" : s.tone}`} data-on={i === j || undefined} role="group" aria-roledescription="slide" aria-label={`${j + 1} of ${n}: ${s.label}`} inert={i !== j}>
      {s.banner ? <Banner s={s} first={j === 0} heading={H} /> : <div className="w"><div className="hzt"><H className="hzh">{s.title}</H>{s.text && <p>{s.text}</p>}{s.points.length > 0 && <ul className="tick">{s.points.map((x) => <li key={x}>{x}</li>)}</ul>}{s.p && <div className="price"><PriceLine p={s.p} /></div>}
        <div className="row">{one ? <><button className="btn p" onClick={async () => { if (await add(s.p!.variantId)) toast("Added to cart"); }}>Add to cart</button><Link className="btn o" href={s.href}>{s.link}</Link></> : <Link className="btn p" href={s.href}>{s.link}</Link>}</div></div>
        <Link className={`hzi n${s.images.length}`} href={s.href} tabIndex={-1} aria-hidden="true">{s.images.map((x) => <Photo key={x.src} src={x.src} alt="" eager={j === 0} />)}</Link></div>}</div>; })}</div>
    {n > 1 && <><button className="hza l" aria-label="Previous slide" onClick={() => step(-1)}><Icon n="right" /></button><button className="hza" aria-label="Next slide" onClick={() => step(1)}><Icon n="right" /></button></>}
    </div>
    {n > 1 && <div className="hzn"><div className="w">
      <div className="hzl">{slides.map((s, j) => <button key={s.id} aria-label={`Show slide ${j + 1}: ${s.label}`} aria-current={i === j || undefined} onClick={() => setI(j)}><span>{s.label}</span><i key={i === j ? `on${i}` : "off"} /></button>)}</div>
      <p className="hzc" aria-live="polite"><b>{two(i + 1)}</b> / {two(n)}</p>
      <button className="hzp" aria-label={paused ? "Play slides" : "Pause slides"} onClick={() => { setPaused(!paused); setHeld(false); }}><svg viewBox="0 0 24 24" aria-hidden="true">{paused ? <path d="M8 5v14l11-7z" /> : <path d="M9 5v14M15 5v14" />}</svg></button>
    </div></div>}
  </section>;
}
export function Popular({ title, tabs }: { title: string; tabs: [string, CardProduct[]][] }) {
  const [i, setI] = useState(0);
  return <><div className="hd"><h2>{title}</h2><div className="tabs">{tabs.map(([t], j) => <button key={t} className="chip" aria-pressed={i === j} onClick={() => setI(j)}>{t}</button>)}</div></div>
    <div className="grid g5 g10" id="tg">{tabs[i][1].map((p) => <Card key={p.id} p={p} />)}</div></>;
}
export type Range = { handle: string; short: string; count: number; types: string[]; products: CardProduct[] };
export function Ranges({ title, ranges }: { title: string; ranges: Range[] }) {
  const [i, setI] = useState(0), r = ranges[i];
  return <><div className="hd"><h2>{title}</h2><div className="tabs">{ranges.map((x, j) => <button key={x.handle} className="chip" aria-pressed={i === j} onClick={() => setI(j)}>{x.short}</button>)}</div></div>
    <div id="rgb"><div className="grid g5 rw">{r.products.map((p) => <Card key={p.id} p={p} />)}</div><div className="tabs rgs">{r.types.map((t) => <Link key={t} className="chip" href={`/categories/${r.handle}${qs({ sub: t })}`}>{t}</Link>)}<Link className="lk" href={`/categories/${r.handle}`}>All {r.count} in {r.short}</Link></div></div></>;
}
export function Finder({ title, text, pairs }: { title: string; text: string; pairs: Record<string, Record<string, number>> }) {
  const router = useRouter(), [a, setA] = useState(pairs["USB-C"] ? "USB-C" : Object.keys(pairs)[0]), [b, setB] = useState(pairs[a].HDMI ? "HDMI" : Object.keys(pairs[a])[0]), n = pairs[a][b];
  return <form id="ff" className="fx" aria-labelledby="fh" onSubmit={(e) => { e.preventDefault(); router.push(`/products${qs({ from: a, to: b })}`); }}>
    <div><h2 id="fh">{title}</h2>{text && <p>{text}</p>}</div>
    <label>From this port<select value={a} onChange={(e) => { setA(e.target.value); setB(Object.keys(pairs[e.target.value])[0]); }}>{Object.keys(pairs).map((x) => <option key={x}>{x}</option>)}</select></label>
    <span className="ar"><Icon n="right" /></span>
    <label>To this port<select value={b} onChange={(e) => setB(e.target.value)}>{Object.keys(pairs[a]).map((x) => <option key={x}>{x}</option>)}</select></label>
    <button className="btn g">Show {n} product{n > 1 ? "s" : ""}</button>
  </form>;
}
export function CopyCode({ link, code }: { link?: boolean; code: string }) {
  const { toast } = useShop();
  return <button type="button" className={link ? "lk" : "btn p"} onClick={() => navigator.clipboard.writeText(code).then(() => toast(`Code ${code} copied. Enter it in your cart.`), () => toast(`Your code is ${code}. Enter it in your cart.`))}>Copy code</button>;
}
const SEEN = "etzin_seen";
const seen = (): string[] => { try { const l = JSON.parse(localStorage.getItem(SEEN) || "[]"); return Array.isArray(l) ? l : []; } catch { return []; } };
/** Remembers the products this visitor opened, in their own browser only. */
export function Remember({ id }: { id: string }) {
  useEffect(() => { try { localStorage.setItem(SEEN, JSON.stringify([id, ...seen().filter((x) => x !== id)].slice(0, 8))); } catch { /* private mode */ } }, [id]);
  return null;
}
/** Loads current product details for ids saved in the browser */
export function useSaved(ids: string[] | null) {
  const [l, setL] = useState<CardProduct[] | null>(null), key = ids?.join(",");
  useEffect(() => { if (key === undefined) return; if (!key) return setL([]); let on = true; fetch(`/api/products?ids=${key}`).then((r) => r.json()).then((x) => on && setL(x)).catch(() => on && setL([])); return () => { on = false; }; }, [key]);
  return l;
}
export function RecentlyViewed({ title }: { title: string }) {
  const [ids, setIds] = useState<string[] | null>(null);
  useEffect(() => setIds(seen().slice(0, 5)), []);
  const l = useSaved(ids);
  return l && l.length > 4 ? <section className="s9"><div className="w"><div className="hd"><h2>{title}</h2></div><div className="grid g5 rw">{l.map((p) => <Card key={p.id} p={p} />)}</div></div></section> : null;
}
