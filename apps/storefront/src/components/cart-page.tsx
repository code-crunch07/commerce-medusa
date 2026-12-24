"use client";
import { useKind } from "./details";
import Link from "next/link";
import { useEffect, useState } from "react";
import { dueOf, lineHref, type Line } from "@/lib/cart-api";
import content from "@/lib/content.json";
import { plural, rs } from "@/lib/format";
import type { CardProduct } from "@/lib/types";
import { Card } from "./card";
import { Coupon, FreeBar, GiftBox, GiftCard, Points, Steps, Totals, useShipping } from "./cart-parts";
import { useShop } from "./shop";
import { Icon, Mark, Photo } from "./ui";

export function CartPage({ popular }: { popular: CardProduct[] }) {
  const kind = useKind(), { cart, ready, busy, wish, setQty, undo, removed, toggleWish, toast } = useShop(), shipping = useShipping(cart, busy), [also, setAlso] = useState<CardProduct[]>([]);
  const ids = [...new Set(cart?.lines.flatMap((l) => l.productId || []))].join(","), has = !!cart?.count;
  useEffect(() => { document.body.classList.toggle("hs", has); return () => document.body.classList.remove("hs"); }, [has]);
  useEffect(() => { if (!ids) return setAlso([]); const c = new AbortController(); fetch(`/api/also?n=4&ids=${ids}`, { signal: c.signal }).then((r) => r.json()).then(setAlso).catch(() => {}); return () => c.abort(); }, [ids]);
  const save = async (l: Line) => {
    const [p] = await fetch(`/api/products?pid=${l.productId}`).then((r) => r.json()).catch(() => []) as CardProduct[];
    if (!p) return toast("We could not save that item. Please try again.");
    if (!wish.includes(p.id)) toggleWish(p.id);
    setQty(l, 0); toast(<>Moved to wishlist <Link href="/wishlist">View</Link></>);
  };
  const undoBar = removed && <p className="undo" role="status">{removed.name} removed <button className="lk" onClick={undo}>Undo</button></p>;
  if (!ready) return <div className="w ch" style={{ minHeight: "60vh" }}><Steps n={0} /><h1>Your cart</h1><p className="mut" role="status">Loading your cart…</p></div>;
  if (!has) return <><div className="w ec">{undoBar}<span><Icon n="cart" /></span><h1>Your cart is empty</h1><p>{wish.length ? `You have ${plural(wish.length, "item")} in your wishlist.` : kind.empty}</p><div className="row"><Link className="btn p" href="/products">Shop all products</Link>{wish.length ? <Link className="btn o" href="/wishlist">View wishlist</Link> : <Link className="btn o" href="/deals">See deals</Link>}</div></div>
    <section className="tint"><div className="w"><div className="hd"><h2>Popular products</h2></div><div className="grid">{popular.map((p) => <Card key={p.id} p={p} />)}</div></div></section></>;
  const due = dueOf(cart!, shipping?.amount), saved = cart!.mrp + (cart!.gift?.price ?? 0) - cart!.total;
  return <>
    <div className="w ch"><Steps n={0} /><h1>Your cart</h1></div>
    <div className="w cart"><div><FreeBar cart={cart!} />{undoBar}
      <ul className="cl2">{cart!.lines.map((l) => { const sv = (l.mrp - l.price) * l.qty, h = lineHref(l); return <li key={l.id}>
        <Link className="ci" href={h} tabIndex={-1} aria-hidden="true"><Photo src={l.image} /></Link><div className="cm"><h3><Link href={h}>{l.name}</Link></h3>{l.option && <p className="mut">{l.option}</p>}</div>
        <div className="cp2"><span className="price">{rs(l.price * l.qty)}</span>{sv > 0 && <><s>{rs(l.mrp * l.qty)}</s><span className="sv">Save {rs(sv)}</span></>}{l.qty > 1 && <span className="mut">{rs(l.price)} each</span>}</div>
        <div className="ca2">{!l.card && <div className="qty"><button onClick={() => setQty(l, l.qty - 1)} aria-label={l.qty > 1 ? `Decrease quantity of ${l.name}` : `Remove ${l.name}`}>{l.qty > 1 ? "−" : <Icon n="bin" />}</button><output>{l.qty}</output><button onClick={() => setQty(l, l.qty + 1)} disabled={l.qty > 98} aria-label={`Increase quantity of ${l.name}`}>+</button></div>}{!l.ring && !l.card && <button className="lk" onClick={() => save(l)}>Move to wishlist</button>}<button className="lk q2" onClick={() => setQty(l, 0)}>Remove</button></div></li>; })}</ul><GiftBox />
      <Link className="lk" href="/products">Continue shopping</Link></div>
      <aside className="sum"><h2>Order summary</h2><Points /><Coupon /><GiftCard shipping={shipping} /><Totals cart={cart!} shipping={shipping} /><Link className="btn p full" href="/checkout"><Icon n="lock" />Checkout</Link><ul className="ass"><li><Icon n="back" />7-day returns</li><li><Icon n="bill" />GST invoice available</li></ul><div className="rzc"><span>Secure payments by</span><Mark html={content.marks.razorpay} /></div></aside></div>
    {also.length > 2 && <section className="tint"><div className="w"><div className="hd"><h2>You may also need</h2></div><div className="grid">{also.map((p) => <Card key={p.id} p={p} />)}</div></div></section>}
    <div className="stick"><span><span className="price">{rs(due)}</span>{saved > 0 && <small>You save {rs(saved)}</small>}</span><Link className="btn p" href="/checkout">Checkout</Link></div>
  </>;
}
