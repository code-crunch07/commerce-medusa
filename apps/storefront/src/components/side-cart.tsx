"use client";
import Link from "next/link";
import { useEffect, useState } from "react";
import { lineHref } from "@/lib/cart-api";
import { plural, rs } from "@/lib/format";
import type { CardProduct } from "@/lib/types";
import { useDetails, useKind } from "./details";
import { FreeBar } from "./cart-parts";
import { usePanel, useShop } from "./shop";
import { Icon, Photo } from "./ui";

export function SideCart() {
  const kind = useKind();
  const { cart, open, closeCart, message, removed, undo, setQty, code, add, busy } = useShop(), { offer, delivery: { free_over: over } } = useDetails(), ref = usePanel(open, closeCart);
  const [also, setAlso] = useState<CardProduct[]>([]);
  const ids = [...new Set(cart?.lines.flatMap((l) => l.productId || []))].join(",");
  useEffect(() => {
    if (!open || !ids) return setAlso([]);
    const c = new AbortController();
    fetch(`/api/also?ids=${ids}`, { signal: c.signal }).then((r) => r.json()).then(setAlso).catch(() => {});
    return () => c.abort();
  }, [open, ids]);
  if (!open) return null;
  const free = !!cart && over != null && (!over || cart.total > over), go = (h: string) => `/products/${h}`;
  return (
    <div id="lay">
      <div className="veil" onClick={closeCart} />
      <div className="sc9" id="sc" ref={ref} role="dialog" aria-modal="true" aria-labelledby="sch" aria-busy={busy}>
        <div className="sch"><h2 id="sch">Your cart{cart?.count ? <> <span>{plural(cart.count, "item")}</span></> : null}</h2><button className="x" aria-label="Close cart" onClick={closeCart}><Icon n="x" /></button></div>
        <div className="scn" role="status">{removed ? <p>Item removed <button className="lk" onClick={undo}>Undo</button></p> : message ? <p className="ok"><Icon n="ok" />{message}</p> : null}</div>
        {cart?.count ? <>
          <FreeBar cart={cart} />
          <div className="scb" tabIndex={-1}>
            <ul>{cart.lines.map((l) => (
              <li key={l.id}>
                <Link href={lineHref(l)} tabIndex={-1} aria-hidden="true"><Photo src={l.image} /></Link>
                <div><h3><Link href={lineHref(l)}>{l.name}</Link></h3>{l.option && <p>{l.option}</p>}
                  <div className="scq">{l.card ? <button className="lk" onClick={() => setQty(l, 0)}>Remove</button> : <div className="qty">
                    <button onClick={() => setQty(l, l.qty - 1)} aria-label={l.qty > 1 ? `Decrease quantity of ${l.name}` : `Remove ${l.name}`}>{l.qty > 1 ? "−" : <Icon n="bin" />}</button>
                    <output>{l.qty}</output>
                    <button onClick={() => setQty(l, l.qty + 1)} disabled={l.qty > 98} aria-label={`Increase quantity of ${l.name}`}>+</button>
                  </div>}<span><b>{rs(l.price * l.qty)}</b>{l.mrp > l.price && <s>{rs(l.mrp * l.qty)}</s>}</span></div>
                  {l.qty > 1 && !l.card && <button className="lk" onClick={() => setQty(l, 0)}>Remove</button>}
                </div>
              </li>))}</ul>
            {also.length > 0 && <div className="scm"><h3>You may also need</h3>{also.map((p) => (
              <div key={p.id}><Photo src={p.image} /><span><Link href={go(p.handle)}>{p.name}</Link><b>{rs(p.lo)}</b></span><button className="btn o" onClick={() => add(p.variantId)} aria-label={`Add ${p.name} to cart`}>Add</button></div>))}</div>}
          </div>
          <div className="scf">
            {cart.code ? <div className="r gn"><span>{cart.code} applied <button className="lk" onClick={() => code(cart.code, false)}>Remove</button></span><span>−{rs(cart.discount)}</span></div>
              : offer && !cart.digital && <div className="r"><span><b>{offer.code}</b> for {offer.text}</span><button className="lk" onClick={() => code(offer.code, true)}>Apply</button></div>}
            {!!cart.gift?.price && <div className="r"><span>Gift wrap</span><span>{rs(cart.gift.price)}</span></div>}
            <div className="r tot"><span>Total</span><span className="price">{rs(cart.total)}</span></div>
            <p>{cart.digital ? "You get the gift card code after you pay." : free ? "Includes taxes and free shipping" : "Includes taxes. Shipping is added at checkout."}</p>
            <Link className="btn p full" href="/checkout"><Icon n="lock" />Checkout</Link>
            <Link className="btn o full" href="/cart">View full cart</Link>
          </div>
        </> : <div className="sce"><Icon n="cart" /><h3>Your cart is empty</h3><p>{kind.empty}</p><Link className="btn p full" href="/products">Shop all products</Link><Link className="btn o full" href="/deals">See deals</Link></div>}
      </div>
    </div>
  );
}
