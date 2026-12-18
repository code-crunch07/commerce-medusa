"use client";
import Link from "next/link";
import { useState } from "react";
import { rs, sized } from "@/lib/format";
import { track } from "@/lib/track";
import type { Together } from "@/lib/types";
import { useShop } from "./shop";
import { Icon, Photo } from "./ui";

type Main = { id: string; name: string; image: string | null; variantId: string; label: string; price: number };
/** The product on this page with the ones the shop picked to go with it, added to the cart in one click. */
export function BoughtTogether({ main, items }: { main: Main; items: Together[] }) {
  const { add, openCart } = useShop(), [off, setOff] = useState<string[]>([]), [pick, setPick] = useState<Record<string, string>>({}), [busy, setBusy] = useState(false);
  const rows = items.map((x) => ({ ...x, on: !off.includes(x.id), v: x.options.find((o) => o.id === pick[x.id]) ?? x.options[x.start] })), chosen = rows.filter((x) => x.on), n = chosen.length + 1, total = chosen.reduce((s, x) => s + x.v.price, main.price);
  const addAll = async (from: HTMLElement) => {
    setBusy(true);
    const list = [{ id: main.id, name: main.name, price: main.price, variant: main.variantId }, ...chosen.map((x) => ({ id: x.id, name: x.name, price: x.v.price, variant: x.v.id }))], added: typeof list = [];
    for (const x of list) if (await add(x.variant)) added.push(x);
    setBusy(false);
    if (added.length) { track("add_to_cart", added.map(({ id, name, price }) => ({ id, name, price, qty: 1 }))); openCart(from, added.length === list.length ? (n === 1 ? "Added to your cart" : `${n} products added to your cart`) : `${added.length} of ${list.length} products added. The rest could not be added.`); }
  };
  return <section className="w tg" aria-labelledby="tg"><h2 id="tg">Bought together</h2><div>
    <ul>
      <li><div className="tgi"><Photo src={main.image && sized(main.image, 256)} /></div><div><small>This product</small><b>{main.name}</b>{main.label && <span className="mut">{main.label}</span>}<span className="price">{rs(main.price)}</span></div></li>
      {rows.map((x) => <li key={x.id} className={x.on ? "" : "no"}><div className="tgi"><Photo src={x.image && sized(x.image, 256)} /><input type="checkbox" checked={x.on} aria-label={`Include ${x.name}`} onChange={() => setOff(x.on ? [...off, x.id] : off.filter((i) => i !== x.id))} /></div>
        <div><Link href={`/products/${x.handle}`}>{x.name}</Link>{x.options.length > 1 && <select aria-label={`Option of ${x.name}`} value={x.v.id} onChange={(e) => setPick({ ...pick, [x.id]: e.target.value })}>{x.options.map((o) => <option key={o.id} value={o.id}>{o.label || x.name}</option>)}</select>}<span className="price">{rs(x.v.price)}</span></div></li>)}
    </ul>
    <div className="tgt"><span>Total for {n === 1 ? "1 product" : `${n} products`}</span><b className="price" aria-live="polite">{rs(total)}</b><button className="btn p" disabled={busy} onClick={(e) => addAll(e.currentTarget)}><Icon n="cart" />{busy ? "Adding…" : n === 1 ? "Add to cart" : `Add all ${n} to cart`}</button></div>
  </div></section>;
}
