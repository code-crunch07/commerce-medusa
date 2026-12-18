"use client";
import Link from "next/link";
import { useEffect, useState } from "react";
import type { Cart } from "@/lib/cart-api";
import { getShipping, type Shipping } from "@/lib/checkout";
import { useFeatures } from "@/lib/features";
import { codeName, isPoints, plural, rs } from "@/lib/format";
import { useAccount } from "./account";
import { useDetails } from "./details";
import { useShop } from "./shop";
import { Icon } from "./ui";

export const Steps = ({ n }: { n: number }) => <ol className="stp3" aria-label="Checkout progress">{["Cart", "Details", "Confirmation"].map((t, i) => <li key={t} className={i < n ? "dn" : i === n ? "cu" : ""} aria-current={i === n ? "step" : undefined}><i>{i < n ? <Icon n="ok" /> : i + 1}</i>{i < n && n < 2 ? <Link href="/cart">{t}</Link> : <span style={{ display: "contents" }}>{t}{i === 1 && <span> and payment</span>}</span>}</li>)}</ol>;

/** Delivery charge from Medusa for what is in the cart now; undefined while loading, null if it could not be read. */
export function useShipping(cart: Cart | null, busy: boolean) {
  const [s, setS] = useState<Shipping | null | undefined>(undefined), id = cart?.id, total = cart?.total;
  useEffect(() => { if (!id || busy) return; let on = true; getShipping(id).then((x) => on && setS(x), () => on && setS(null)); return () => { on = false; }; }, [id, total, busy]);
  return s;
}
export function Coupon() {
  const { cart, code } = useShop(), { offer } = useDetails(), [v, setV] = useState(""), [err, setErr] = useState("");
  if (!cart || isPoints(cart.code)) return null;
  const apply = async () => { const c = v.trim().toUpperCase(); if (!c) return setErr("Enter a code."); setErr(""); if (!(await code(c, true))) setErr("This code does not work for this cart. It may have ended, or need a bigger order."); };
  return cart.code ? <div className="cpn on"><Icon n="tag" /><span><b>{cart.code} applied</b>You save {rs(cart.discount)}</span><button type="button" className="lk" onClick={() => code(cart.code, false)}>Remove</button></div>
    : <>{offer && <div className="cpn"><Icon n="tag" /><span><b>{offer.code}</b>{offer.text}</span><button type="button" className="lk" onClick={() => code(offer.code, true)}>Apply</button></div>}
      <details className="cpo"><summary>{offer ? "Have another code?" : "Have a code?"}</summary><div className="pin"><input aria-label="Coupon code" placeholder="Coupon code" autoCapitalize="characters" value={v} onChange={(e) => setV(e.target.value)} onKeyDown={(e) => { if (e.key === "Enter") { e.preventDefault(); apply(); } }} /><button type="button" className="btn o" onClick={apply}>Apply</button></div><p className="err" role="status">{err}</p></details></>;
}
/** Reward points: use them here, or see what this order earns. */
export function Points() {
  const { cart, busy, act } = useShop(), { customer, me, ready } = useAccount(), rules = useFeatures()?.points, [have, setHave] = useState(0), [err, setErr] = useState(""), [wait, setWait] = useState(false), who = customer?.id, on = !!rules;
  useEffect(() => { if (!who || !on) return setHave(0); let go = true; me<{ balance: number }>("points").then((x) => go && setHave(x.balance), () => {}); return () => { go = false; }; }, [who, on, me]);
  if (!cart || !ready) return null;
  const used = isPoints(cart.code), can = rules ? Math.floor(Math.min(have, cart.items * rules.share / 100 + 1e-6)) : 0, earn = rules ? Math.floor(cart.total * rules.rate / 100 + 1e-6) : 0;
  const set = async (use: boolean) => { setErr(""); setWait(true); await act((id) => me("points", { body: { cart_id: id, use } }).catch((e) => setErr((e as Error).message))); setWait(false); };
  if (!rules && !used) return null;
  return <div className="ptb">{used ? <div className="cpn on"><Icon n="tag" /><span><b>{cart.discount.toLocaleString("en-IN")} points used</b>You save {rs(cart.discount)}</span><button type="button" className="lk" disabled={busy || wait} onClick={() => set(false)}>Remove</button></div>
    : customer && have > 0 && !cart.code && rules && (can >= rules.min ? <div className="cpn"><Icon n="tag" /><span><b>Use {can.toLocaleString("en-IN")} points</b>Save {rs(can)}. You have {have.toLocaleString("en-IN")}.</span><button type="button" className="lk" disabled={busy || wait} onClick={() => set(true)}>{wait ? "Applying…" : "Use"}</button></div>
      : <p className="note">You have {plural(have, "point")}. {have < rules.min ? `You can use them from ${rules.min}.` : `Add ${rs(Math.max(1, Math.ceil(rules.min * 100 / rules.share - cart.items)))} more to use points.`}</p>)}
    {err && <p className="err" role="alert">{err}</p>}
    {earn > 0 && <p className="note">{customer ? `You earn ${plural(earn, "point")} on this order.` : <><Link className="lk" href="/account?next=/checkout">Log in</Link> to earn {plural(earn, "point")} on this order.</>}</p>}</div>;
}
export function Totals({ cart, shipping }: { cart: Cart; shipping: Shipping | null | undefined }) {
  const mrp = cart.mrp > cart.items, saved = cart.mrp - cart.total;
  return <><div className="r"><span>{mrp ? "MRP" : "Subtotal"} ({plural(cart.count, "item")})</span><span>{rs(cart.mrp)}</span></div>{mrp && <div className="r gn"><span>Discount on MRP</span><span>−{rs(cart.mrp - cart.items)}</span></div>}{cart.discount > 0 && <div className="r gn"><span>{codeName(cart.code)}</span><span>−{rs(cart.discount)}</span></div>}
    <div className="r"><span>Shipping</span><span className={shipping?.amount === 0 ? "gn" : ""}>{shipping ? (shipping.amount ? rs(shipping.amount) : "Free") : shipping === null ? "Shown before you pay" : "…"}</span></div><div className="r tot"><span>Total</span><span className="price">{rs(cart.total + (shipping?.amount ?? 0))}</span></div><p className="note" style={{ marginTop: 0 }}>Includes all taxes</p>{saved > 0 && <p className="sav">You save {rs(saved)} on this order</p>}</>;
}
/** How far the cart is from free delivery. Nothing when delivery is never free. */
export const FreeBar = ({ cart }: { cart: Cart }) => { const over = useDetails().delivery.free_over; if (over == null) return null; const free = !over || cart.total > over; return <div className={`fs ${free ? "ok" : ""}`}><Icon n="truck" /><div><p>{free ? <b>Your order ships free</b> : <>Add <b>{rs(Math.max(1, Math.floor(over - cart.total) + 1))}</b> more for free shipping</>}</p>{!free && <progress max={over + 1} value={cart.total} aria-label="Progress to free shipping" />}</div></div>; };
