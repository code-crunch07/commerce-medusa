"use client";
import Link from "next/link";
import { useState } from "react";
import { plural, rs, sized } from "@/lib/format";
import type { CardProduct } from "@/lib/types";
import { useDesign } from "@/lib/use-design";
import { CompareButton } from "./compare";
import { useShop } from "./shop";
import { Stars } from "./stars";
import { StyleCard } from "./style/card";
import { Icon, Photo } from "./ui";

export function CartButton({ p }: { p: CardProduct }) {
  const { cart, add, setQty, toast } = useShop(), [adding, setAdding] = useState(false);
  if (p.soldOut) return <button className="btn" disabled>Out of stock</button>;
  if (p.options > 1) return <Link className="btn o" href={`/products/${p.handle}`}>See {p.options} options</Link>;
  const line = cart?.lines.find((l) => l.variantId === p.variantId);
  if (line) return (
    <div className="stp" role="group" aria-label="Quantity in cart">
      <button onClick={() => setQty(line, line.qty - 1)} aria-label={`Remove one ${p.name}`}>−</button>
      <span><b>{line.qty}</b> in cart</span>
      <button onClick={() => setQty(line, line.qty + 1)} aria-label={`Add one more ${p.name}`}>+</button>
    </div>
  );
  return (
    <button className="btn p" aria-label={`Add ${p.name} to cart`} disabled={adding}
      onClick={async () => { setAdding(true); const ok = await add(p.variantId); setAdding(false); if (ok) toast("Added to cart"); }}>
      <Icon n="cart" />{adding ? "Adding…" : "Add to cart"}
    </button>
  );
}
export function WishButton({ p, text }: { p: CardProduct; text?: boolean }) {
  const { wish, toggleWish } = useShop(), on = wish.includes(p.id);
  return text
    ? <button className="lk" aria-pressed={on} onClick={() => toggleWish(p.id)}>{on ? "Saved to wishlist" : "Save to wishlist"}</button>
    : <button className="wish" aria-pressed={on} aria-label={`Save ${p.name}`} onClick={() => toggleWish(p.id)}><Icon n="heart" /></button>;
}
/** The product card of the shop design in use. */
export function Card({ p }: { p: CardProduct }) { const { style } = useDesign(); return style === "classic" ? <Classic p={p} /> : <StyleCard s={style} p={p} />; }
function Classic({ p }: { p: CardProduct }) {
  const [hover, setHover] = useState(false), [ready, setReady] = useState(false);
  return (
    <article className={`card${p.soldOut ? " oos" : ""}${ready ? " two-img" : ""}`} onPointerEnter={(e) => e.pointerType === "mouse" && setHover(true)}>
      <div className="im">
        {p.best >= 10 ? <span className="off">{p.off ? "" : "Up to "}{p.best}% off</span> : p.isNew ? <span className="off new">New</span> : null}
        <Photo src={p.image} />
        {/* eslint-disable-next-line @next/next/no-img-element */}
        {hover && p.image2 && <img className="alt" alt="" src={sized(p.image2, 384)} onLoad={() => setReady(true)} />}
      </div>
      <WishButton p={p} />
      <CompareButton id={p.id} name={p.name} icon />
      <div className="bd">
        <h3><Link href={`/products/${p.handle}`}>{p.name}</Link></h3>
        {p.rating && <Stars n={p.rating.average} count={p.rating.count} />}
        <ul className="sp">{p.badges.map((b) => <li key={b}>{b}</li>)}</ul>
        <div className="pr"><span className="price">{p.lo < p.hi && <small>From </small>}{rs(p.lo)}</span>{p.off > 0 && <><s>{rs(p.mrp)}</s><span className="sv">Save {rs(p.mrp - p.lo)}</span></>}</div>
        <div className="cb"><CartButton p={p} /></div>
      </div>
    </article>
  );
}
export const PriceLine = ({ p }: { p: CardProduct }) => <>{p.lo < p.hi ? `From ${rs(p.lo)}` : rs(p.lo)}{p.off > 0 && <s>{rs(p.mrp)}</s>}</>;
export const countText = (n: number) => plural(n, "product");
