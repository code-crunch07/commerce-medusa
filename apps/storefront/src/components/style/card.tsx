"use client";
import Link from "next/link";
import { useState } from "react";
import { rs, sized } from "@/lib/format";
import type { CardProduct } from "@/lib/types";
import { useShop } from "../shop";
import { Icon } from "../ui";
import { from, itemOf, Styled, useAddAll, type Style } from "./shared";

/* eslint-disable @next/next/no-img-element */
const Heart = ({ p, sv }: { p: CardProduct; sv?: boolean }) => { const { wish, toggleWish } = useShop(), on = wish.includes(p.id); return <button className={`x-like${sv ? " x-sv" : ""}`} aria-pressed={on} aria-label={`Save ${p.name}`} onClick={() => toggleWish(p.id)}><Icon n="heart" /></button>; };
export { Heart };
export const Price = ({ p }: { p: CardProduct }) => <p className="x-pr">{from(p)}{p.off > 0 && <s>{rs(p.mrp)}</s>}</p>;
/** A product in the Jewellery design (its second photo shows it worn) or the Fashion design (sizes can be added straight from the photo). */
export function Piece({ s, p, big, eager }: { s: Style; p: CardProduct; /** The large first card */ big?: boolean; eager?: boolean }) {
  const { addAll, busy } = useAddAll(), [near, setNear] = useState(false), href = `/products/${p.handle}`, jewel = s === "jewel", w = big ? 1200 : 640;
  const quick = p.soldOut ? <span className="x-qa">Sold out</span>
    : p.sizes || p.options > 1 ? <Link className="x-qa" href={href}>{p.sizes ? "Choose your size" : "See the options"}</Link>
    : <button className="x-qa" disabled={busy} onClick={(e) => addAll([itemOf(p)], e.currentTarget)}>{busy ? "Adding…" : "Add to cart"}</button>;
  return <article className={`x-c${p.image2 ? " x-w" : ""}${big ? jewel ? " x-ft" : " x-bigp" : ""}`} onPointerEnter={() => setNear(true)}>
    <div className="x-pw"><Link className="x-ph" href={href} tabIndex={-1} aria-hidden="true">
      {p.image ? <img className="x-one" src={sized(p.image, w)} alt="" loading={eager ? "eager" : "lazy"} /> : <span className="x-noim">Photo coming soon</span>}
      {p.image2 && (jewel || near) && <img className="x-two" src={sized(p.image2, w)} alt="" loading="lazy" />}</Link>
      {!jewel && !p.soldOut && p.sizes?.length && p.sizes.length < 7 ? <div className="x-szs">{p.sizes.map(([l, v]) => <button key={v} disabled={busy} aria-label={`Add ${p.name}, size ${l}`} onClick={(e) => addAll([itemOf(p, v)], e.currentTarget)}>{l}</button>)}</div> : quick}
      {(p.off > 0 || p.isNew) && <span className="x-tag">{p.off > 0 ? `${p.off}% off` : "New"}</span>}</div>
    <Heart p={p} /><h3><Link href={href}>{p.name}</Link></h3><Price p={p} />
  </article>;
}
export const StyleCard = ({ s, p }: { s: Style; p: CardProduct }) => <Styled s={s}><Piece s={s} p={p} /></Styled>;
