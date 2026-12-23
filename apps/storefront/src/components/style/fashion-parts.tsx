"use client";
import Link from "next/link";
import { useState } from "react";
import { rs, sized } from "@/lib/format";
import type { CardProduct } from "@/lib/types";
import { Piece } from "./card";
import { from, pieces, press, useSet, useTurns } from "./shared";

/* eslint-disable @next/next/no-img-element */
export type Panel = { id: string; title: string; text: string; href: string; link: string; image: string; colour: string };
/** Tall panels in the colour of the clothes. One is open at a time: point at another, or tap it. */
export function Panels({ list }: { list: Panel[] }) {
  const { i, setI, box } = useTurns(list.length, 5000);
  return <section className="x-hero" ref={box} aria-label="New collection">{list.map((p, j) => { const H = j ? "h2" : "h1"; return <Link key={p.id} href={p.href} className={i === j ? "x-on" : undefined} style={{ "--b": p.colour } as React.CSSProperties} aria-label={`${p.title}. ${p.link}`}
    onPointerEnter={(e) => { if (e.pointerType === "mouse") setI(j); }} onFocus={(e) => { if (e.target.matches(":focus-visible")) setI(j); }} onClick={(e) => { if (i !== j) { e.preventDefault(); setI(j); } }}>
    <img src={sized(p.image, 1100)} alt="" loading={j ? "lazy" : "eager"} fetchPriority={j ? undefined : "high"} /><div><H>{p.title}</H>{p.text && <p>{p.text}</p>}<span className="x-btn x-lt">{p.link}</span></div></Link>; })}
    <span className="x-turn" role="group" aria-label="Slides">{list.map((p, j) => <button key={p.id} {...press(i === j)} aria-label={p.title} onClick={() => setI(j)} />)}</span></section>;
}
export type Look = { name: string; image: string; list: CardProduct[] };
export function Looks({ looks }: { looks: Look[] }) {
  const [i, setI] = useState(0), [off, setOff] = useState<string[]>([]), l = looks[i], on = l.list.filter((p) => !off.includes(p.id)), set = useSet(on);
  return <section className="x-look"><div className="x-im">{looks.map((x, j) => <img key={x.name} className={i === j ? "x-on" : undefined} src={sized(x.image, 1100)} alt={i === j ? `${x.name} look` : ""} loading="lazy" />)}</div>
    <div className="x-t"><h2>One Look, One Tap</h2><div className="x-tabs" role="group" aria-label="Looks">{looks.map((x, j) => <button key={x.name} {...press(i === j)} onClick={() => { setI(j); setOff([]); }}>{x.name}</button>)}</div>
      <ul>{l.list.map((p) => <li key={p.id}><label><input type="checkbox" checked={!off.includes(p.id)} onChange={(e) => setOff(e.target.checked ? off.filter((x) => x !== p.id) : [...off, p.id])} />{p.name}</label>{!off.includes(p.id) && set.select(p)}<span>{from(p)}</span></li>)}</ul>
      {set.ask && <p className="x-err" role="alert">Choose a size for each piece first.</p>}
      <button className="x-btn" disabled={!on.length || set.busy} onClick={(e) => set.buy(e.currentTarget)}>{!on.length ? "Pick at least one piece" : set.busy ? "Adding…" : `Add ${on.length === l.list.length ? "the full look" : pieces(on.length)}, ${rs(set.total)}`}</button></div></section>;
}
export function Dyes({ list }: { list: { name: string; back: string; ink: string; list: CardProduct[] }[] }) {
  const [i, setI] = useState(0);
  return <><div className="x-dye" role="group" aria-label="Colours">{list.map((c, j) => <button key={c.name} {...press(i === j)} style={{ "--b": c.back, "--f": c.ink } as React.CSSProperties} onClick={() => setI(j)}>{c.name}</button>)}</div><div className="x-grid x-dyeg">{list[i].list.map((p) => <Piece key={p.id} s="fashion" p={p} />)}</div></>;
}
