"use client";
import Link from "next/link";
import { useEffect, useState } from "react";
import { call, creditOf, dueOf, type Cart } from "@/lib/cart-api";
import { getShipping, type Shipping } from "@/lib/checkout";
import { useFeatures } from "@/lib/features";
import { codeName, isPoints, plural, rs } from "@/lib/format";
import { useAccount } from "./account";
import { useDetails } from "./details";
import { useShop } from "./shop";
import { Icon } from "./ui";

export const Steps = ({ n }: { n: number }) => <ol className="stp3" aria-label="Checkout progress">{["Cart", "Details", "Confirmation"].map((t, i) => <li key={t} className={i < n ? "dn" : i === n ? "cu" : ""} aria-current={i === n ? "step" : undefined}><i>{i < n ? <Icon n="ok" /> : i + 1}</i>{i < n && n < 2 ? <Link href="/cart">{t}</Link> : <span style={{ display: "contents" }}>{t}{i === 1 && <span> and payment</span>}</span>}</li>)}</ol>;

/** Gift cards go by email. */
const NOTHING: Shipping = { id: "", name: "", amount: 0 };
/** Delivery charge from Medusa for what is in the cart now; undefined while loading, null if it could not be read. */
export function useShipping(cart: Cart | null, busy: boolean) {
  const [s, setS] = useState<Shipping | null | undefined>(undefined), id = cart?.id, total = cart?.total, digital = !!cart?.digital;
  useEffect(() => { if (!id || busy) return; let on = true; getShipping(id).then((x) => on && setS(x), () => on && setS(null)); return () => { on = false; }; }, [id, total, busy]);
  return digital ? NOTHING : s;
}
export function Coupon() {
  const { cart, code } = useShop(), { offer } = useDetails(), [v, setV] = useState(""), [err, setErr] = useState("");
  if (!cart || isPoints(cart.code) || (cart.digital && !cart.code)) return null;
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
  const used = isPoints(cart.code), can = rules ? Math.floor(Math.min(have, (cart.items - cart.cards) * rules.share / 100 + 1e-6)) : 0, earn = rules ? Math.floor((cart.total - cart.cards) * rules.rate / 100 + 1e-6) : 0;
  const set = async (use: boolean) => { setErr(""); setWait(true); await act((id) => me("points", { body: { cart_id: id, use } }).catch((e) => setErr((e as Error).message))); setWait(false); };
  if (!rules && !used) return null;
  return <div className="ptb">{used ? <div className="cpn on"><Icon n="tag" /><span><b>{cart.discount.toLocaleString("en-IN")} points used</b>You save {rs(cart.discount)}</span><button type="button" className="lk" disabled={busy || wait} onClick={() => set(false)}>Remove</button></div>
    : customer && have > 0 && !cart.code && rules && (can >= rules.min ? <div className="cpn"><Icon n="tag" /><span><b>Use {can.toLocaleString("en-IN")} points</b>Save {rs(can)}. You have {have.toLocaleString("en-IN")}.</span><button type="button" className="lk" disabled={busy || wait} onClick={() => set(true)}>{wait ? "Applying…" : "Use"}</button></div>
      : <p className="note">You have {plural(have, "point")}. {have < rules.min ? `You can use them from ${rules.min}.` : `Add ${rs(Math.max(1, Math.ceil(rules.min * 100 / rules.share - cart.items + cart.cards)))} more to use points.`}</p>)}
    {err && <p className="err" role="alert">{err}</p>}
    {earn > 0 && <p className="note">{customer ? `You earn ${plural(earn, "point")} on this order.` : <><Link className="lk" href="/account?next=/checkout">Log in</Link> to earn {plural(earn, "point")} on this order.</>}</p>}</div>;
}
export function Totals({ cart, shipping }: { cart: Cart; shipping: Shipping | null | undefined }) {
  const mrp = cart.mrp > cart.items, wrap = cart.gift?.price ?? 0, saved = cart.mrp + wrap - cart.total, card = creditOf(cart, shipping?.amount);
  return <><div className="r"><span>{mrp ? "MRP" : "Subtotal"} ({plural(cart.count, "item")})</span><span>{rs(cart.mrp)}</span></div>{mrp && <div className="r gn"><span>Discount on MRP</span><span>−{rs(cart.mrp - cart.items)}</span></div>}{cart.discount > 0 && <div className="r gn"><span>{codeName(cart.code)}</span><span>−{rs(cart.discount)}</span></div>}{cart.gift && <div className="r"><span>{cart.gift.wrap ? "Gift wrap" : "Gift note"}</span><span className={wrap ? "" : "gn"}>{wrap ? rs(wrap) : "Free"}</span></div>}
    {!cart.digital && <div className="r"><span>Shipping</span><span className={shipping?.amount === 0 ? "gn" : ""}>{shipping ? (shipping.amount ? rs(shipping.amount) : "Free") : shipping === null ? "Shown before you pay" : "…"}</span></div>}{card > 0 && <div className="r gn"><span>Gift card</span><span>−{rs(card)}</span></div>}<div className="r tot"><span>{card > 0 ? "To pay" : "Total"}</span><span className="price">{rs(dueOf(cart, shipping?.amount))}</span></div><p className="note" style={{ marginTop: 0 }}>Includes all taxes</p>{saved > 0 && <p className="sav">You save {rs(saved)} on this order</p>}</>;
}
/** How far the cart is from free delivery. Nothing when delivery is never free. */
export const FreeBar = ({ cart }: { cart: Cart }) => { const over = useDetails().delivery.free_over; if (over == null || cart.digital) return null; const free = !over || cart.total > over; return <div className={`fs ${free ? "ok" : ""}`}><Icon n="truck" /><div><p>{free ? <b>Your order ships free</b> : <>Add <b>{rs(Math.max(1, Math.floor(over - cart.total) + 1))}</b> more for free shipping</>}</p>{!free && <progress max={over + 1} value={cart.total} aria-label="Progress to free shipping" />}</div></div>; };

/** Pay with a gift card. */
export function GiftCard({ shipping }: { shipping?: Shipping | null }) {
  const { cart, busy, act } = useShop(), sells = useFeatures()?.cards, [v, setV] = useState(""), [err, setErr] = useState(""), [wait, setWait] = useState(false);
  if (!cart || (!sells && !cart.credit) || cart.digital) return null;
  const go = async (action: "use" | "drop") => {
    if (action === "use" && !v.trim()) return setErr("Enter the code of your gift card.");
    setErr(""); setWait(true); let ok = true;
    await act((id) => call("/store/gift-card", { body: { cart_id: id, action, code: v } }).catch((e) => { ok = false; setErr((e as Error).message); })); if (ok) setV(""); setWait(false);
  };
  const left = cart.credit ? cart.credit.left - creditOf(cart, shipping?.amount) : 0;
  return cart.credit ? <div className="cpn on gcu"><Icon n="gift" /><span><b>Gift card ending {cart.credit.last}</b>{left > 0 ? `${rs(left)} stays on the card` : "Fully used on this order"}</span><button type="button" className="lk" disabled={busy || wait} onClick={() => go("drop")}>Remove</button></div>
    : <details className="cpo"><summary>Have a gift card?</summary><div className="pin"><input aria-label="Gift card code" placeholder="XXXX-XXXX-XXXX-XXXX" autoCapitalize="characters" autoComplete="off" spellCheck={false} maxLength={24} value={v} onChange={(e) => setV(e.target.value)} onKeyDown={(e) => { if (e.key === "Enter") { e.preventDefault(); void go("use"); } }} /><button type="button" className="btn o" disabled={busy || wait} onClick={() => go("use")}>{wait ? "Checking…" : "Apply"}</button></div><p className="err" role="status">{err}</p></details>;
}
/** Gift wrap and a note for the parcel. */
export function GiftBox() {
  const { cart, busy, act } = useShop(), rules = useFeatures()?.gift, g = cart?.gift, [open, setOpen] = useState(false), [wrap, setWrap] = useState(true), [from, setFrom] = useState(""), [message, setMessage] = useState(""), [err, setErr] = useState(""), [wait, setWait] = useState(false);
  if (!cart || cart.digital || (!rules && !g)) return null;
  const save = async (b: { wrap: boolean; from: string; message: string }) => { setErr(""); setWait(true); let ok = true; await act((id) => call("/store/gift", { body: { cart_id: id, ...b } }).catch((e) => { ok = false; setErr((e as Error).message); })); setWait(false); if (ok) setOpen(false); };
  const edit = () => { setWrap(g ? g.wrap : true); setFrom(g?.from ?? ""); setMessage(g?.message ?? ""); setErr(""); setOpen(true); };
  if (!open) return <div className="gfb"><Icon n="gift" /><div><b>{g ? (g.wrap ? "Gift wrap added" : "Gift note added") : "Is this a gift?"}</b>{g?.message ? <q>{g.message}{g.from && <span>{g.from}</span>}</q> : <p>{g ? "No note." : rules!.price ? `Gift wrap is ${rs(rules!.price)}. A note is free.` : "Gift wrap and a note are free."}</p>}</div><div className="gfa">{rules && <button type="button" className="lk" onClick={edit}>{g ? "Edit" : "Add"}</button>}{g && <button type="button" className="lk" disabled={busy || wait} onClick={() => save({ wrap: false, from: "", message: "" })}>Remove</button>}</div></div>;
  return <form className="gfb form one" onSubmit={(e) => { e.preventDefault(); if (!wrap && !message.trim()) return setErr("Choose gift wrap or write a note."); void save({ wrap, from: from.trim(), message: message.trim() }); }}>
    <label className="ck"><input type="checkbox" checked={wrap} onChange={(e) => setWrap(e.target.checked)} />Gift wrap, {rules?.price ? rs(rules.price) : "free"}</label>
    <label>Note (optional)<textarea rows={3} maxLength={300} value={message} onChange={(e) => setMessage(e.target.value)} /><small className="hp">We print it on a card in the parcel. There are no prices in the box.</small></label><label>From (optional)<input value={from} maxLength={60} onChange={(e) => setFrom(e.target.value)} /></label>
    {err && <p className="err" role="alert">{err}</p>}<div className="row"><button className="btn p" disabled={busy || wait}>{wait ? "Saving…" : "Save"}</button><button type="button" className="btn o" onClick={() => setOpen(false)}>Cancel</button></div></form>;
}
