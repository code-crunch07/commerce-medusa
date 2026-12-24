"use client";
import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import { rs, sized } from "@/lib/format";
import { track } from "@/lib/track";
import type { CardProduct, Variant } from "@/lib/types";
import { WaLink, useDetails, useKind } from "../details";
import { FindSize } from "../ring-sizer";
import { choices, closest, dot } from "../product-view";
import { useShop } from "../shop";
import { Stars } from "../stars";
import { StockAlert } from "../stock-alert";
import { Icon } from "../ui";
import { PinCheck, Split } from "./buy-parts";
import { Heart, Piece } from "./card";
import { pieces, press, Styled, useSet, type Style } from "./shared";

/* eslint-disable @next/next/no-img-element */
type Props = { s: Style; card: CardProduct; about: string; images: string[]; variants: Variant[]; start: number; crumbs: [string, string][]; facts: string[][]; points: string[]; chart: string[][]; mates: CardProduct[]; more: CardProduct[]; moreHref: string; children?: React.ReactNode };
/** The details people compare first, in this order. */
const FIRST = ["Purity", "Metal", "Metal weight", "Stone weight", "Stone"];
/** "Slim band: Sits flat" is a name and what it means. */
const Point = ({ t }: { t: string }) => { const i = t.indexOf(": "), named = i > 0 && i < 50; return <li>{named && <b>{t.slice(0, i)}</b>}<span>{named ? t.slice(i + 2) : t}</span></li>; };
/** Width and height in millimetres, when the product details give them. */
const measure = (facts: string[][]) => { const f = (k: string) => Number(/^([\d.]+)\s*mm$/i.exec(facts.find(([a]) => a.toLowerCase() === k)?.[1] ?? "")?.[1]), w = f("width"), h = f("height"); return w > 0 && h > 0 && w < 90 && h < 90 ? [w, h] : null; };
/** A price split typed as product details: Gold value, Diamond value, Making charge and GST, in rupees. It shows only while it adds up to the price. */
const split = (facts: string[][], price: number): [string, number][] | null => {
  const f = (r: RegExp) => Number((facts.find(([k]) => r.test(k))?.[1] ?? "").replace(/[₹,\s]/g, "")), l = ([["Gold", /^(gold|metal) value$/i], ["Diamonds", /^(diamond|stone) value$/i], ["Making", /^making charges?$/i], ["GST", /^gst$/i]] as [string, RegExp][]).map(([t, r]): [string, number] => [t, f(r)]).filter(([, n]) => n > 0);
  return l.length > 1 && Math.abs(l.reduce((a, [, n]) => a + n, 0) - price) < price / 100 ? l : null;
};
function SizeFinder({ sizes, pick }: { sizes: string[]; pick: (s: string) => void }) {
  const [h, setH] = useState("165"), [w, setW] = useState("60"), [said, setSaid] = useState("");
  const find = () => { const b = +w / (+h / 100) ** 2; if (!(+h > 110 && +h < 230 && +w > 25 && +w < 200)) return setSaid("Enter your height in cm and your weight in kg."); const at = ["XS", "S", "M", "L", "XL", "XXL", "3XL"], i = Math.max(0, Math.min(6, Math.round((b - 18.5) / 2.7))), s = [...sizes].sort((x, y) => Math.abs(at.indexOf(x) - i) - Math.abs(at.indexOf(y) - i))[0]; pick(s); setSaid(`We suggest ${s}. It is picked for you above. This is an estimate, so check the size chart too.`); };
  return <div className="x-guide"><label>Height in cm<input type="number" value={h} min={110} max={230} onChange={(e) => setH(e.target.value)} /></label><label>Weight in kg<input type="number" value={w} min={25} max={200} onChange={(e) => setW(e.target.value)} /></label><button type="button" className="x-btn x-ol" onClick={find}>Suggest a size</button><p role="status">{said}</p></div>;
}
export function StyleProduct({ s, card: p, about, images, variants, start, crumbs, facts, points, chart, mates, more, moreHref, children }: Props) {
  const kind = useKind(), { visits } = useDetails(), { add, openCart } = useShop(), jewel = s === "jewel", keys = choices(variants), sizeKey = keys.find((k) => kind.sizes.includes(k));
  const [sel, setSel] = useState(start), [sized0, setSized] = useState(!sizeKey), [ask, setAsk] = useState(false), [photo, setPhoto] = useState(images[0] ?? ""), [zoom, setZoom] = useState(false), [busy, setBusy] = useState(false), [bar, setBar] = useState(false), [guide, setGuide] = useState(false);
  const v = variants[sel], off = v.mrp > v.price ? Math.round((1 - v.price / v.mrp) * 100) : 0, box = useRef<HTMLDivElement>(null), buy = useRef<HTMLDivElement>(null), sizes = useRef<HTMLDivElement>(null), dialog = useRef<HTMLDialogElement>(null);
  const seen = photo && !images.includes(photo) ? [photo, ...images] : images, worn = p.image2, mm = jewel ? measure(facts) : null, money = v.parts ?? split(facts, v.price), set = useSet(mates), story = jewel && !!worn && points.length > 0, x0 = useRef<number | null>(null);
  const main = jewel ? FIRST.map((k) => facts.find(([a, b]) => a === k && !keys.includes(k) && b.length < 22)).filter((x): x is string[] => !!x).slice(0, 4) : [];
  const letters = sizeKey ? [...new Set(variants.filter((x) => !x.soldOut).map((x) => x.attrs[sizeKey]))].filter((x) => /^(XS|S|M|L|XL|XXL|3XL)$/.test(x)) : [];
  const first = useRef({ id: p.id, name: p.name, price: variants[start].price }); useEffect(() => { const t = setTimeout(() => track("view_item", [first.current]), 1200); return () => clearTimeout(t); }, []);
  useEffect(() => { const o = new IntersectionObserver(([e]) => setBar(!e.isIntersecting && e.boundingClientRect.top < 0)); o.observe(buy.current!); return () => o.disconnect(); }, []);
  const choose = (k: string, val: string) => { if (k === sizeKey) { setSized(true); setAsk(false); } const i = closest(variants, keys, sel, k, val); setSel(i); if (k !== sizeKey && variants[i].image) setPhoto(variants[i].image!); };
  const needSize = () => { if (sized0) return false; setAsk(true); sizes.current?.scrollIntoView({ block: "center" }); sizes.current?.querySelector("button")?.focus({ preventScroll: true }); return true; };
  const addNow = async (el: HTMLElement) => { if (needSize()) return; setBusy(true); const ok = await add(v.id); setBusy(false); if (ok) { track("add_to_cart", [{ id: p.id, name: p.name, price: v.price, qty: 1 }]); openCart(el, "Added to your cart"); } };
  const aim = (e: React.PointerEvent | React.MouseEvent) => { const im = box.current?.querySelector("img"), r = box.current?.getBoundingClientRect(); if (im && r) im.style.transformOrigin = `${((e.clientX - r.left) / r.width) * 100}% ${((e.clientY - r.top) / r.height) * 100}%`; };
  const swipe = { onTouchStart: (e: React.TouchEvent) => { x0.current = !zoom && e.touches.length === 1 ? e.touches[0].clientX : null; }, onTouchEnd: (e: React.TouchEvent) => { if (x0.current === null) return; const d = e.changedTouches[0].clientX - x0.current, i = seen.indexOf(photo) + (d < 0 ? 1 : -1); x0.current = null; if (Math.abs(d) > 45 && seen[i]) setPhoto(seen[i]); } };
  const label = v.soldOut ? "Out of stock" : busy ? "Adding…" : !sized0 ? `Choose a ${sizeKey!.toLowerCase()}` : "Add to cart", price = <>{rs(v.price)}{off > 0 && <s style={{ marginLeft: 12, fontSize: ".65em", fontWeight: 400 }}>{rs(v.mrp)}</s>}</>, details = facts.filter(([k]) => !/ value$|^making charge|^gst$/i.test(k));
  const crumb = <nav className="x-crumb" aria-label="Breadcrumb"><Link href="/">Home</Link>{crumbs.map(([t, h]) => <Link key={h} href={h}>{t}</Link>)}</nav>;
  const info = <><h1>{p.name}</h1>{p.rating && <a href="#rv"><Stars n={p.rating.average} count={p.rating.count} /></a>}{jewel && about && <p className="x-ab">{about}</p>}<p className="x-big">{price}</p><p className="x-tax">Includes GST</p>
    {keys.map((k) => { const size = k === sizeKey, cur = size && !sized0 ? "" : v.attrs[k] ?? "", vals = [...new Set(variants.map((x) => x.attrs[k]).filter(Boolean))], t = kind.labels[k] ?? k; return <div key={k} className="x-opt" role="group" aria-label={t} ref={size ? sizes : undefined}><div className="x-lg">{t}{size ? letters.length > 2 ? <button type="button" className="x-lk" aria-expanded={guide} onClick={() => setGuide(!guide)}>Find my size</button> : k === "Ring size" ? <FindSize sizes={vals} pick={(x) => choose(k, x)} /> : k !== "Bangle size" && kind.sizeGuide && <Link className="x-lk" href={`/guides/${kind.sizeGuide}`}>Find my size</Link> : <span>{cur}</span>}</div>
      <div className={`x-ops${jewel && size && vals.every((x) => x.length < 4) ? " x-eq" : ""}`}>{vals.map((x) => { const fits = variants.some((y) => y.attrs[k] === x && !y.soldOut && keys.every((j) => j === k || (y.attrs[j] || "") === (v.attrs[j] || ""))), d = dot(k, x); return <button key={x} {...press(x === cur)} className={fits ? undefined : "x-na"} onClick={() => choose(k, x)}>{d && <i className="x-dotc" style={{ background: d }} />}{x}</button>; })}</div>
      {size && ask && <p className="x-err" role="alert">Choose your {k.toLowerCase()} first.</p>}{size && guide && <SizeFinder sizes={letters} pick={(x) => choose(k, x)} />}</div>; })}
    <div className="x-buy" ref={buy}><button className="x-btn" disabled={v.soldOut || busy} onClick={(e) => addNow(e.currentTarget)}>{label}</button><Heart p={p} sv /></div>
    {v.soldOut && <StockAlert variantId={v.id} name={p.name} />}
    {jewel && <div className="x-help">{visits && <Link href={`/visit?product=${p.handle}`}><Icon n="cal" />Book a visit or video call</Link>}<WaLink text={`I have a question about: ${p.name}`}><Icon n="chat" />Ask on WhatsApp</WaLink></div>}
    <PinCheck />{jewel && <ul className="x-sure"><li><Icon n="back" /><Link href="/help/returns">7-day returns</Link></li><li><Icon n="bill" />GST invoice</li><li><Icon n="lock" />Secure payment</li></ul>}
    {!jewel && visits && <Link className="x-lk" style={{ display: "inline-block", marginTop: 16 }} href={`/visit?product=${p.handle}`}>See it in the shop or on a video call</Link>}
    {money && <div className="x-opt"><div className="x-lg" style={{ padding: 0 }}>Where your money goes</div><Split parts={money} />{v.parts && v.gold && <p className="x-tax" style={{ marginTop: 10 }}>{v.gold}</p>}</div>}
    <div style={{ marginTop: 28, borderTop: "1px solid var(--x-line)" }}>
      {!story && (points.length > 0 || !jewel && about) && <details open><summary>{jewel ? "About this piece" : "Fit and cloth"}</summary><div>{!jewel && about && <p>{about}</p>}{jewel ? <ul className="x-pts">{points.map((t) => <Point key={t} t={t} />)}</ul> : points.map((t) => <p key={t} style={{ marginTop: 8 }}>{t}</p>)}</div></details>}
      {details.length > 0 && <details open={story}><summary>{kind.specs}</summary><div><dl className="x-lines" style={{ gridTemplateColumns: "auto 1fr" }}>{details.map(([a, b]) => <div key={a} style={{ display: "contents" }}><dt>{a}</dt><dd>{b}</dd></div>)}</dl></div></details>}
      {chart.length > 1 && <details><summary>Size chart</summary><div className="x-chart"><table><tbody>{chart.map((r, i) => <tr key={i}>{r.map((x, j) => (i ? <td key={j}>{x}</td> : <th key={j}>{x}</th>))}</tr>)}</tbody></table></div></details>}
      {[kind.faq.warranty, kind.faq.back].map(([q, a]) => <details key={q}><summary>{q}</summary><div>{a}</div></details>)}
      {!jewel && <details><summary>Ask us about it</summary><div>{kind.ask.product[1]}. <WaLink className="x-lk" text={`I have a question about: ${p.name}`}>Open WhatsApp</WaLink></div></details>}</div></>;
  return <Styled s={s}>
    {jewel ? <div className="x-pd2"><div className="x-st"><div className="x-sg"><div {...swipe} className={`x-vw${zoom ? " x-z" : ""}`} ref={box} onClick={(e) => { aim(e); setZoom(!zoom); }} onPointerMove={(e) => zoom && aim(e)} onPointerLeave={() => setZoom(false)}>{photo ? <img key={photo} className="x-wn" src={sized(photo, 1400)} alt={p.name} fetchPriority="high" /> : <span className="x-noim">Photo coming soon</span>}</div>{seen.length > 1 && <div className="x-th">{seen.map((g, i) => <button key={g} {...press(g === photo)} aria-label={`Photo ${i + 1}`} onClick={() => { setPhoto(g); setZoom(false); }}><img src={sized(g, 160)} alt="" /></button>)}</div>}</div>
      {main.length > 1 && <dl className="x-fct">{main.map(([a, b]) => <div key={a}><dt>{a}</dt><dd>{b}</dd></div>)}</dl>}</div><div className="x-inf">{crumb}{info}</div></div>
    : <div className="x-wrap">{crumb}<div className="x-pd"><div className="x-gal">{seen.length ? [...seen.slice(0, 5).map((g) => [g, ""]), ...(seen.length === 1 ? [[seen[0], "x-up"], [seen[0], "x-lo"]] : [])].map(([g, c], i) => <div key={g + c} className={c || undefined}><button aria-label={`Enlarge photo ${i + 1}`} onClick={() => { setPhoto(g); dialog.current?.showModal(); }}><img src={sized(g, i ? 900 : 1400)} alt={i ? "" : p.name} loading={i ? "lazy" : "eager"} /></button></div>) : <div><span className="x-noim">Photo coming soon</span></div>}</div><div className="x-info">{info}</div></div></div>}
    {story && <section className="x-abt"><img src={sized(worn!, 1400)} alt="" loading="lazy" /><div><h2>About This Piece</h2><ul className="x-pts">{points.map((t) => <Point key={t} t={t} />)}</ul></div></section>}
    {mm && <section className="x-size"><div><h2>How Big It Really Is</h2><p>{mm[0]} mm wide and {mm[1]} mm tall, shown next to a ₹10 coin.</p></div><div className="x-mmw"><figure><i className="x-real" style={{ "--w": mm[0], "--h": mm[1] } as React.CSSProperties} />{p.name}</figure><figure><div className="x-coin">10</div>₹10 coin, 27 mm</figure></div></section>}
    {mates.length > 0 && <section className="x-wrap"><div className="x-hd"><h2>{jewel ? "Make It A Set" : "Wear It With"}</h2></div>{jewel ? <div className="x-duo2"><Piece s={s} p={p} />{mates.map((x) => <div key={x.id}><Piece s={s} p={x} />{set.select(x)}</div>)}<div className="x-tt"><span>{set.ask ? "Choose the sizes first" : `${pieces(mates.length + 1)} together`}</span><output>{rs(v.price + set.total)}</output><button className="x-btn" disabled={v.soldOut || set.busy} onClick={async (e) => { const el = e.currentTarget; if (needSize()) return; if (set.check()) return; setBusy(true); const ok = await add(v.id); setBusy(false); if (ok) set.buy(el); }}>{set.busy || busy ? "Adding…" : "Add them all"}</button></div></div> : <div className="x-grid">{mates.map((x) => <Piece key={x.id} s={s} p={x} />)}</div>}</section>}
    {children}
    {more.length > 0 && <section className="x-wrap" style={{ marginBottom: "clamp(56px,7vw,104px)" }}><div className="x-hd"><h2>{jewel ? "More To Look At" : "You May Also Like"}</h2><Link className="x-lk" href={moreHref}>See all</Link></div><div className="x-grid">{more.map((x) => <Piece key={x.id} s={s} p={x} />)}</div></section>}
    <div className={`x-stk${bar ? " x-on" : ""}`} inert={!bar}>{photo && <img src={sized(photo, 160)} alt="" />}<b>{p.name}</b><span>{rs(v.price)}</span><button className="x-btn" disabled={v.soldOut || busy} onClick={(e) => addNow(e.currentTarget)}>{label}</button></div>
    <dialog className="x-zoom" ref={dialog} aria-label={`Photo of ${p.name}`}><button className="x-ic" aria-label="Close photo" onClick={() => dialog.current?.close()}><Icon n="x" /></button>{photo && <img src={sized(photo, 1900)} alt={p.name} loading="lazy" onClick={() => dialog.current?.close()} />}</dialog>
  </Styled>;
}
