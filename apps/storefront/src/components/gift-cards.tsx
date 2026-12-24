"use client";
import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import { call, CartError, type Gift } from "@/lib/cart-api";
import { useFeatures } from "@/lib/features";
import { rs } from "@/lib/format";
import { useAccount } from "./account";
import { ShopName, WaLink } from "./details";
import { useForm } from "./form";
import { useShop } from "./shop";
import { Icon } from "./ui";

const date = (d: string) => new Date(d).toLocaleDateString("en-IN", { day: "numeric", month: "long", year: "numeric", timeZone: "Asia/Kolkata" });
/** Today or later, on Indian time, the way a date field wants it. */
const dayIn = (n: number) => new Date(Date.now() + 5.5 * 3_600_000 + n * 86_400_000).toISOString().slice(0, 10);

export function GiftCards() {
  const features = useFeatures(), r = features?.cards, { customer } = useAccount(), { act, openCart } = useShop(), [amount, setAmount] = useState<number | null>(null), [own, setOwn] = useState(false), [custom, setCustom] = useState(""), [message, setMessage] = useState(""), [day, setDay] = useState(""), [busy, setBusy] = useState(false), [err, setErr] = useState("");
  const f = useForm<Record<"to_name" | "email" | "from_name", string>>({ to_name: "", email: "", from_name: "" }, ["email"]), { fill } = f, picked = own ? Number(custom) || 0 : amount ?? r?.amounts[0] ?? 0;
  useEffect(() => { if (customer) fill({ from_name: customer.name }); }, [customer, fill]);
  if (!features) return <div className="w ch" style={{ minHeight: "60vh" }}><h1>Gift cards</h1><p className="mut" role="status">Loading…</p></div>;
  const submit = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault(); if (busy || !r) return; setErr("");
    if (own && (!Number.isInteger(picked) || picked < r.min || picked > r.max)) return setErr(`Choose an amount from ${rs(r.min)} to ${rs(r.max)}, in whole rupees.`);
    if (!f.valid()) return;
    const el = e.currentTarget.querySelector<HTMLElement>("button[type=submit]"), body = { amount: picked, to_name: f.v.to_name, to_email: f.v.email, from_name: f.v.from_name, message, send_on: f.v.email ? day : "" }; let bad = "";
    setBusy(true);
    const ok = await act((cart_id) => call("/store/gift-card/buy", { body: { cart_id, ...body } }).catch((x) => { if (x instanceof CartError && x.status === 400 && !/completed/i.test(x.message)) bad = x.message; else throw x; }), true);
    setBusy(false); if (bad) setErr(bad); else if (ok) { setMessage(""); openCart(el, "Gift card added to your cart"); }
  };
  return <><div className="w ch"><h1>Gift Cards</h1><p className="mut">{r ? `${features.emails ? "Sent by email, or ready for you to forward." : "You get a code after ordering, ready to forward."} Good for ${r.months} months.` : "Gift cards are not for sale right now. You can still check one below."}</p></div>
    <div className="w gc1">{r && <form className="form" noValidate ref={f.ref} onSubmit={submit}>
      <fieldset className="f2 gca"><legend>Amount</legend>{r.amounts.map((a) => <button type="button" key={a} className="chip" aria-pressed={!own && picked === a} onClick={() => { setOwn(false); setAmount(a); }}>{rs(a)}</button>)}<button type="button" className="chip" aria-pressed={own} onClick={() => setOwn(true)}>Other amount</button></fieldset>
      {own && <label className="f2">Your amount in rupees<input inputMode="numeric" value={custom} maxLength={7} onChange={(e) => setCustom(e.target.value.replace(/\D/g, ""))} /><small className="hp">From {rs(r.min)} to {rs(r.max)}</small></label>}
      {f.field("Who is it for?", "to_name", { maxLength: 60, autoComplete: "off" })}{f.field("From", "from_name", { maxLength: 60, autoComplete: "name" })}
      {f.field(features.emails ? "Their email (optional)" : "Their email (optional, saved with the card)", "email", { type: "email", autoComplete: "off" }, "f2", features.emails ? "We send the card there. Leave it empty to get the code yourself." : "You get the code after ordering and can pass it on.")}
      {features.emails && f.v.email && <label className="f2">Send it on (optional)<input type="date" min={dayIn(1)} max={dayIn(179)} value={day} onChange={(e) => setDay(e.target.value)} /><small className="hp">Leave it empty to send it as soon as you have paid.</small></label>}
      <label className="f2">Message (optional)<textarea rows={3} maxLength={300} value={message} onChange={(e) => setMessage(e.target.value)} /></label>
      {err && <p className="cerr f2" role="alert" style={{ margin: 0 }}>{err}</p>}<button type="submit" className="btn p f2" disabled={busy}>{busy ? "Adding…" : `Add ${picked ? `${rs(picked)} ` : ""}gift card to cart`}</button></form>}
      <aside>{r && <div className="gcv" aria-hidden="true"><Icon n="gift" /><b><ShopName /></b><strong>{picked ? rs(picked) : "Gift card"}</strong><p>{message || "Your message appears here."}</p><span>{f.v.to_name ? `For ${f.v.to_name}` : "For someone special"}{f.v.from_name && `, from ${f.v.from_name}`}</span></div>}<Balance /></aside></div></>;
}
function Balance() {
  const [v, setV] = useState(""), [out, setOut] = useState<{ left: number; expires_at: string | null } | null>(null), [err, setErr] = useState(""), [busy, setBusy] = useState(false);
  const go = async (e: React.FormEvent) => { e.preventDefault(); if (!v.trim()) return setErr("Enter the code."); setErr(""); setOut(null); setBusy(true); try { setOut(await call("/store/gift-card/check", { body: { code: v } })); } catch (x) { setErr(x instanceof CartError ? x.message : "We could not check that now. Please try again."); } setBusy(false); };
  return <form className="bx1" onSubmit={go}><h2>Check a Gift Card</h2><p className="mut" style={{ margin: "6px 0 12px" }}>See what is left on a card.</p><div className="pin"><input aria-label="Gift card code" placeholder="XXXX-XXXX-XXXX-XXXX" autoCapitalize="characters" autoComplete="off" spellCheck={false} maxLength={24} value={v} onChange={(e) => setV(e.target.value)} /><button className="btn o" disabled={busy}>{busy ? "Checking…" : "Check"}</button></div><div role="status">{out && <p style={{ marginTop: 12 }}><b>{rs(out.left)} left</b>{out.expires_at && <>. Use it by {date(out.expires_at)}.</>}</p>}{err && <p className="err">{err}</p>}</div></form>;
}
type Bought = { id: string; code: string; amount: number; to_name: string; to_email: string | null; send_on: string | null; sent: boolean; expires_at: string };
/** The codes of gift cards bought in an order. They are made a moment after the payment. */
export function OrderCards({ id }: { id: string }) {
  const [l, setL] = useState<Bought[] | null>(null), { toast } = useShop(), left = useRef(8);
  useEffect(() => {
    let t: ReturnType<typeof setTimeout>, on = true;
    const load = () => call("/store/gift-card/order", { body: { order_id: id } }).then((x) => { if (!on) return; if (x.cards.length || !--left.current) setL(x.cards); else t = setTimeout(load, 2000); }, () => { if (on) setL([]); });
    void load(); return () => { on = false; clearTimeout(t); };
  }, [id]);
  const copy = async (code: string) => { try { await navigator.clipboard.writeText(code); toast("Code copied"); } catch { toast("Select the code to copy it."); } };
  return <div className="box bx1 gco"><h2>Your Gift Cards</h2>{!l ? <p className="mut" role="status">Making your gift card…</p> : l.length ? <ul>{l.map((k) => <li key={k.id}><div><b className="gcc">{k.code}</b><button type="button" className="lk" onClick={() => copy(k.code)}>Copy</button></div><p>{rs(k.amount)} for {k.to_name}. Use it by {date(k.expires_at)}.</p>{k.to_email && (k.sent || k.send_on) && <p className="mut">{k.sent ? `Sent to ${k.to_email}` : `We send it to ${k.to_email} on ${date(k.send_on!)}`}</p>}</li>)}</ul> : <p className="mut">Your gift card appears here once the payment has arrived. Reload this page in a few minutes, or <WaLink className="lk" text="My gift card has not arrived yet.">message us</WaLink>.</p>}<p className="note">Anyone who has the code can spend the card, so share it only with the person it is for. <Link className="lk" href="/gift-cards">Check a balance</Link></p></div>;
}
export const GiftNote = ({ g }: { g: Gift | null }) => (g?.message ? <div className="gfb"><Icon n="gift" /><div><b>Your note</b><q>{g.message}{g.from && <span>{g.from}</span>}</q></div></div> : null);
