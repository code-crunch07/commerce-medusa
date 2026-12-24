"use client";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { call, lineHref } from "@/lib/cart-api";
import { ORDER_FIELDS, pinState, STATES, toMedusa, toOrder, toStatus, type Order, type Status } from "@/lib/checkout";
import { useEmails, useFeatures } from "@/lib/features";
import { codeName, plural, rs } from "@/lib/format";
import { send, useAccount, type Address } from "./account";
import { Lines } from "./checkout-page";
import { useForm } from "./form";
import { GiftNote, OrderCards } from "./gift-cards";
import { InvoiceButton } from "./invoice";
import { Login } from "./login";
import { ReturnRequest } from "./return-request";
import { Badge, canReturn, Courier, day, headline, Progress } from "./order-parts";
import { useShop } from "./shop";
import { Icon, Photo } from "./ui";
import { WaLink, ShopName } from "./details";

const NAV: [string, string, string][] = [["/account", "Overview", "home"], ["/account/orders", "Orders", "bill"], ["/account/addresses", "Addresses", "truck"], ["/account/details", "Your details", "user"]];
export function AccountShell({ children }: { children: React.ReactNode }) {
  const { customer, ready, leave } = useAccount(), { toast } = useShop(), path = usePathname(), router = useRouter(), points = useFeatures()?.points;
  if (!ready) return <div className="w page" style={{ minHeight: "60vh" }}><p className="mut" role="status">Loading your account…</p></div>;
  if (!customer) return <Login />;
  return <div className="w ac"><nav aria-label="Account">{(points ? [...NAV.slice(0, 2), ["/account/points", "Reward points", "tag"], ...NAV.slice(2)] : NAV).map(([h, l, i]) => <Link key={h} href={h} aria-current={path === h || (h !== "/account" && path.startsWith(h)) ? "page" : undefined}><Icon n={i} />{l}</Link>)}<Link href="/wishlist"><Icon n="heart" />Wishlist</Link><button onClick={() => leave().then(() => { router.push("/account"); toast("You are logged out"); }, () => toast("We could not log you out. Please try again."))}><Icon n="right" />Log out</button></nav><div>{children}</div></div>;
}
function useOrders(id?: string) {
  const { me } = useAccount(), [l, setL] = useState<Order[] | null>(null), [bad, setBad] = useState(false);
  useEffect(() => { let on = true; me<{ orders: unknown[] }>(`orders?limit=100&order=-created_at&${ORDER_FIELDS}${id ? `&id=${encodeURIComponent(id)}` : ""}`).then((r) => on && setL(r.orders.map(toOrder)), () => on && setBad(true)); return () => { on = false; }; }, [me, id]);
  return { l, bad };
}
const Wait = ({ bad, what }: { bad: boolean; what: string }) => <p className={bad ? "cerr" : "mut"} role="status">{bad ? `We could not load your ${what}. Reload the page to try again.` : `Loading your ${what}…`}</p>;
function BuyAgain({ o }: { o: Order }) {
  const { add, addRing, openCart, toast } = useShop(), [busy, setBusy] = useState(false), again = o.lines.filter((l) => !l.card);
  if (!again.length) return null;
  return <button className="btn p" disabled={busy} onClick={async (e) => { const el = e.currentTarget; setBusy(true); let n = 0; for (const l of again) if (l.ring ? await addRing(l.ring) : l.variantId && (await add(l.variantId, l.qty))) n++; setBusy(false); if (n) openCart(el, n === again.length ? "Added to your cart" : `${n} of ${again.length} items added. The rest are not available.`); else toast("These items are not available right now."); }}>{busy ? "Adding…" : "Buy again"}</button>;
}
const Return = ({ o }: { o: Order }) => canReturn(o) ? <Link className="btn o" href={`/account/orders/${o.id}#return`}>Return or replace</Link> : null;
const OrderCard = ({ o }: { o: Order }) => <article className="oc"><header><div><span>Order</span><b>{o.number}</b></div><div><span>Placed</span><b>{day(o.date)}</b></div><div><span>Total</span><b>{rs(o.total)}</b></div><Link className="lk" href={`/account/orders/${o.id}`}>View details</Link></header>
  <div className="ob"><div><Badge s={o.status} /><p className="ow">{headline(o.status)}</p><div className="ot">{o.lines.slice(0, 4).map((i) => <Link key={i.id} href={lineHref(i)} title={i.name}><Photo src={i.image} alt={i.name} /></Link>)}<p>{o.lines[0]?.name}{o.lines.length > 1 && <span>and {o.lines.length - 1} more</span>}</p></div></div><div className="oa">{o.status.stage < 3 && !o.status.canceled ? <Link className="btn p" href={`/account/orders/${o.id}`}>Track order</Link> : <BuyAgain o={o} />}<Return o={o} /></div></div></article>;
const None = () => <div className="nor"><h2>No orders yet</h2><p>Orders you place while logged in appear here. Use <Link className="lk" href="/track">order tracking</Link> for guest orders.</p><Link className="btn p" href="/products">Shop all products</Link></div>;

export function Overview() {
  const { customer: c } = useAccount(), { wish } = useShop(), { l, bad } = useOrders(), a = c!.addresses.find((x) => x.def) ?? c!.addresses[0];
  return <><h1>Hello{c!.name ? `, ${c!.name.split(" ")[0]}` : ""}</h1><p className="mut">{c!.email}</p>
    <div className="qk">{([["/account/orders", "bill", l?.length ?? "–", "Orders"], ["/wishlist", "heart", wish.length, "Wishlist"], ["/account/addresses", "truck", c!.addresses.length, c!.addresses.length === 1 ? "Saved address" : "Saved addresses"]] as const).map(([h, i, n, t]) => <Link key={h} href={h}><Icon n={i} /><b>{n}</b>{t}</Link>)}</div>
    <div className="hd"><h2>Latest order</h2>{!!l?.length && <Link className="lk" href="/account/orders">All orders</Link>}</div>{!l ? <Wait bad={bad} what="orders" /> : l[0] ? <OrderCard o={l[0]} /> : <None />}
    <div className="dg2" style={{ marginTop: 24 }}><div><h2 className="sh3">Default address</h2>{a ? <AddressCard a={a} /> : <div className="ad"><p>No address saved yet.</p><Link className="btn o" href="/account/addresses">Add address</Link></div>}</div><div><h2 className="sh3">Need help?</h2><div className="ad"><p>Questions about an order, a return or whether a product fits? We usually reply within 24 hours.</p><WaLink className="btn o"><Icon n="chat" />WhatsApp us</WaLink></div></div></div></>;
}
export function Orders() {
  const { l, bad } = useOrders(), [f, setF] = useState(0); if (!l) return <><h1>Orders</h1><Wait bad={bad} what="orders" /></>;
  const going = l.filter((o) => o.status.stage < 3 && !o.status.canceled), done = l.filter((o) => o.status.stage === 3 && !o.status.canceled), sets: [string, Order[]][] = [["All", l], ["On the way", going], ["Delivered", done]];
  return <><h1>Orders</h1>{l.length ? <><div className="tabs of1" role="group" aria-label="Filter orders">{sets.map(([t, x], i) => <button key={t} className="chip" aria-pressed={f === i} onClick={() => setF(i)}>{t} ({x.length})</button>)}</div><div>{sets[f][1].map((o) => <OrderCard key={o.id} o={o} />)}{!sets[f][1].length && <p className="mut">No orders here.</p>}</div></> : <div style={{ marginTop: 20 }}><None /></div>}</>;
}
export function OrderDetail({ id }: { id: string }) {
  const { l, bad } = useOrders(id), o = l?.[0], [track, setTrack] = useState<Status | null>(null), number = o?.number, email = o?.email;
  // Courier numbers are only given out by the tracking service.
  useEffect(() => { if (!number || !email) return; let on = true; call("/store/track", { body: { number, contact: email } }).then((r) => on && setTrack(toStatus(r.order)), () => {}); return () => { on = false; }; }, [number, email]);
  const back = <Link className="lk bk" href="/account/orders"><Icon n="left" />All orders</Link>;
  if (!l) return <>{back}<Wait bad={bad} what="order" /></>;
  if (!o) return <>{back}<h1>We can’t find that order</h1><p className="mut" style={{ marginTop: 8 }}>It is not linked to this account.</p></>;
  return <>{back}<div className="oh"><div><h1>Order {o.number}</h1><p className="mut">Placed on {day(o.date)}</p></div><Badge s={o.status} /></div>{o.test && <p className="smp">This is a test order. No payment was taken.</p>}
    {o.cards && <OrderCards id={o.id} />}
    {!o.digital && <div className="bx1"><div className="hd"><h2>{headline(o.status)}</h2></div><Progress s={o.status} />{!o.status.canceled && <p className="note">Courier number: <Courier s={track ?? o.status} /></p>}</div>}
    <div className="bx1"><h2>Items</h2><Lines l={o.lines} /><GiftNote g={o.gift} /><div className="sumx">{o.discount > 0 && <div className="r gn"><span>{codeName(o.code)}</span><span>−{rs(o.discount)}</span></div>}{o.gift && <div className="r"><span>{o.gift.wrap ? "Gift wrap" : "Gift note"}</span><span>{o.gift.price ? rs(o.gift.price) : "Free"}</span></div>}{!o.digital && <div className="r"><span>Shipping</span><span>{o.shipping ? rs(o.shipping) : "Free"}</span></div>}{o.card > 0 && <div className="r gn"><span>Gift card</span><span>−{rs(o.card)}</span></div>}<div className="r tot"><span>Total</span><span className="price">{rs(o.total)}</span></div></div><div className="row" style={{ marginTop: 16 }}><BuyAgain o={o} /><InvoiceButton o={o} /></div></div>
    {!o.status.canceled && o.status.stage === 0 && !o.digital && <ChangeOrder o={o} />}
    <ReturnRequest o={o} />
    <div className="dg2"><div><h2 className="sh3">{o.digital ? "Your address" : "Delivery address"}</h2><div className="ad"><b>{o.address[0]}</b><p>{o.address.slice(1).map((x, i) => <span key={i} style={{ display: "block" }}>{x}</span>)}</p><p>{o.phone.replace(/^(\+91)(\d{5})/, "$1 $2 ")}</p>{o.gstin && <p>GST invoice: {o.business}, {o.gstin}</p>}</div></div><div><h2 className="sh3">Problem with this order?</h2><div className="ad"><p>Send us a message. Your order number is already filled in.</p><WaLink className="btn o" text={`I need help with order ${o.number}.`}><Icon n="chat" />WhatsApp us</WaLink></div></div></div></>;
}
/** Before packing, a customer can cancel or send the order somewhere else in the same state. */
function ChangeOrder({ o }: { o: Order }) {
  const { me } = useAccount(), [mode, setMode] = useState<"" | "cancel" | "address">(""), [busy, setBusy] = useState(false), [err, setErr] = useState(""), state = o.address.at(-1) ?? "";
  const f = useForm<Record<"name" | "tel" | "a1" | "a2" | "lm" | "pin" | "city", string>>({ name: o.address[0] ?? "", tel: o.phone.replace(/^\+91/, ""), a1: "", a2: "", lm: "", pin: "", city: "" }, ["lm"]);
  const go = async (body: object) => { setBusy(true); setErr(""); try { await me("my-order", { body: { order_id: o.id, ...body } }); location.reload(); } catch (e) { setErr((e as Error).message); setBusy(false); } };
  const sameState = !f.v.pin || !pinState(f.v.pin) || pinState(f.v.pin) === state;
  return <div className="bx1 chg"><h2>Change of plans?</h2><p className="mut">You can {o.cards ? "" : "cancel this order or "}change the delivery address until we pack it.</p>
    {mode === "" && <div className="row"><button type="button" className="btn o" onClick={() => setMode("address")}>Change address</button>{!o.cards && <button type="button" className="btn o" onClick={() => setMode("cancel")}>Cancel order</button>}</div>}
    {mode === "cancel" && <div className="chq" role="group" aria-label="Cancel this order"><p><b>Cancel order {o.number}?</b> {o.card > 0 ? "Money from your gift card goes back onto the card. Any other payment goes back to the way you paid within 5 to 7 working days." : o.test ? "This is a test order." : "Any payment goes back to the way you paid within 5 to 7 working days."}</p><div className="row"><button type="button" className="btn p" disabled={busy} onClick={() => go({ action: "cancel" })}>{busy ? "Cancelling…" : "Yes, cancel order"}</button><button type="button" className="btn o" disabled={busy} onClick={() => setMode("")}>Keep my order</button></div></div>}
    {mode === "address" && <form className="form" noValidate ref={f.ref} onSubmit={(e) => { e.preventDefault(); if (f.valid() && sameState) go({ action: "address", address: f.v }); }}>{f.field("Full name", "name", { autoComplete: "name" })}{f.field("Mobile number", "tel", { type: "tel", inputMode: "numeric", autoComplete: "tel-national" })}{f.field("Flat, house or building", "a1", { autoComplete: "address-line1" }, "f2")}{f.field("Area and street", "a2", { autoComplete: "address-line2" }, "f2")}{f.field("Landmark (optional)", "lm", {}, "f2")}{f.field("Pincode", "pin", { inputMode: "numeric", autoComplete: "postal-code" })}{f.field("City", "city", { autoComplete: "address-level2" })}
      <p className="f2 note" role={sameState ? undefined : "alert"}>{sameState ? `The new address must be in ${state || "the same state"}, because the GST on your invoice depends on it.` : `This pincode is outside ${state}. To send it there, cancel this order and order again.`}</p>
      <div className="row f2"><button className="btn p" disabled={busy || !sameState}>{busy ? "Saving…" : "Save new address"}</button><button type="button" className="btn o" disabled={busy} onClick={() => setMode("")}>Back</button></div></form>}
    {err && <p className="err" role="alert">{err}</p>}</div>;
}
type Entry = { id: string; kind: "earn" | "use" | "back" | "gift"; points: number; order_number: string | null; note: string | null; created_at: string };
const WHY = { earn: "Earned on order", use: "Used on order", back: "Returned from order" };
export function PointsPage() {
  const { me } = useAccount(), features = useFeatures(), r = features?.points, [d, setD] = useState<{ balance: number; coming: number; entries: Entry[] } | null>(null), [bad, setBad] = useState(false);
  useEffect(() => { let on = true; me<NonNullable<typeof d>>("points?all=1").then((x) => on && setD(x), () => on && setBad(true)); return () => { on = false; }; }, [me]);
  if (!d || !features) return <><h1>Reward points</h1><Wait bad={bad} what="points" /></>;
  return <><h1>Reward points</h1>{!r && <p className="smp" style={{ marginTop: 16 }}>Points cannot be earned or used right now. The ones you have stay on your account.</p>}
    <div className="ptc"><div><span>You have</span><b>{plural(d.balance, "point")}</b><span>Worth {rs(Math.max(0, d.balance))}</span></div>{d.coming > 0 && <div><span>On the way</span><b>{plural(d.coming, "point")}</b><span>Added 7 days after delivery</span></div>}</div>
    {r && <div className="bx1"><h2>How it works</h2><ul className="pth"><li>You earn {plural(r.rate, "point")} for every ₹100 you spend on products. Delivery charges do not count.</li><li>Points are added 7 days after your order arrives.</li><li>1 point is worth ₹1. Use them in your cart from {r.min} points, for up to {r.share}% of an order.</li><li>Points cannot be used together with a coupon code.</li></ul><Link className="btn p" href="/products">Shop all products</Link></div>}
    <div className="bx1"><h2>History</h2>{d.entries.length ? <ul className="ptl">{d.entries.map((e) => <li key={e.id}><div>{e.kind === "gift" ? e.note || <>From <ShopName /></> : `${WHY[e.kind]} ${e.order_number ?? ""}`}<span>{day(e.created_at)}</span></div><b className={e.points > 0 ? "gn" : ""}>{e.points > 0 ? "+" : "−"}{Math.abs(e.points).toLocaleString("en-IN")}</b></li>)}</ul> : <p className="mut">Nothing yet. Your first points appear here after your next order.</p>}</div></>;
}
const AddressCard = ({ a, children }: { a: Address; children?: React.ReactNode }) => <div className="ad">{a.def && <span className="os">Default</span>}<b>{a.name}</b><p>{[a.a1, a.a2, a.lm, `${a.city} ${a.pin}`, a.state].filter(Boolean).map((x, i) => <span key={i} style={{ display: "block" }}>{x}</span>)}</p><p>+91 {a.tel.slice(0, 5)} {a.tel.slice(5)}</p>{children}</div>;
export function Addresses() {
  const { customer: c, me, refresh } = useAccount(), { toast } = useShop(), [edit, setEdit] = useState<Address | "new" | null>(null), [sure, setSure] = useState(""), [busy, setBusy] = useState(false);
  const run = async (f: () => Promise<unknown>, m: string) => { setBusy(true); try { await f(); await refresh(); setEdit(null); setSure(""); toast(m); } catch { toast("We could not save that. Please try again."); } setBusy(false); };
  return <><div className="oh"><h1>Addresses</h1>{!edit && <button className="btn p" onClick={() => setEdit("new")}>Add address</button>}</div>
    {edit ? <AddressForm key={edit === "new" ? "new" : edit.id} a={edit === "new" ? null : edit} busy={busy} cancel={() => setEdit(null)} save={(v) => run(() => me(`customers/me/addresses${edit === "new" ? "" : `/${edit.id}`}`, { body: toMedusa(v, edit === "new" ? !c!.addresses.length : edit.def) }), "Address saved")} />
      : c!.addresses.length ? <div className="dg3">{c!.addresses.map((a) => <AddressCard key={a.id} a={a}><div className="row">{sure === a.id ? <><span>Delete this address?</span><button className="lk" disabled={busy} onClick={() => run(() => me(`customers/me/addresses/${a.id}`, { method: "DELETE" }), "Address deleted")}>Yes, delete</button><button className="lk" onClick={() => setSure("")}>Keep</button></> : <><button className="lk" onClick={() => setEdit(a)}>Edit</button>{!a.def && <button className="lk" disabled={busy} onClick={() => run(() => me(`customers/me/addresses/${a.id}`, { body: { is_default_shipping: true } }), "Default address changed")}>Make default</button>}<button className="lk" onClick={() => setSure(a.id)}>Delete</button></>}</div></AddressCard>)}</div> : <p className="mut">No address saved yet. Add one to check out faster.</p>}</>;
}
type AF = Record<"name" | "tel" | "a1" | "a2" | "lm" | "pin" | "city" | "state", string>;
function AddressForm({ a, busy, cancel, save }: { a: Address | null; busy: boolean; cancel: () => void; save: (v: AF) => void }) {
  const { customer } = useAccount(), f = useForm<AF>(a ? { name: a.name, tel: a.tel, a1: a.a1, a2: a.a2, lm: a.lm, pin: a.pin, city: a.city, state: a.state } : { name: customer!.name, tel: customer!.tel, a1: "", a2: "", lm: "", pin: "", city: "", state: "" }, ["lm"]);
  return <form className="form bx1" noValidate ref={f.ref} onSubmit={(e) => { e.preventDefault(); if (f.valid()) save(f.v); }}><h2 className="f2">{a ? "Edit address" : "New address"}</h2>{f.field("Full name", "name", { autoComplete: "name" })}{f.field("Mobile number", "tel", { type: "tel", inputMode: "numeric", autoComplete: "tel-national" })}{f.field("Flat, house or building", "a1", { autoComplete: "address-line1" }, "f2")}{f.field("Area and street", "a2", { autoComplete: "address-line2" }, "f2")}{f.field("Landmark (optional)", "lm", {}, "f2")}{f.field("Pincode", "pin", { inputMode: "numeric", autoComplete: "postal-code" })}{f.field("City", "city", { autoComplete: "address-level2" })}
    <label className="f2">State<select name="state" value={f.v.state} aria-invalid={!!f.bad.state} onChange={(e) => f.set("state", e.target.value)}><option value="">Select state</option>{STATES.map((s) => <option key={s}>{s}</option>)}</select>{f.bad.state && <span className="err">{f.bad.state}</span>}</label><div className="row f2"><button className="btn p" disabled={busy}>{busy ? "Saving…" : "Save address"}</button><button type="button" className="btn o" onClick={cancel}>Cancel</button></div></form>;
}
export function DetailsForm() {
  const { customer: c, me, refresh } = useAccount(), { toast } = useShop(), [busy, setBusy] = useState(false), f = useForm<Record<string, string>>({ name: c!.name, tel: c!.tel, gst: c!.gst, biz: c!.biz }, ["tel", "gst", "biz"]), emails = useEmails(), [link, setLink] = useState(""), [wait, setWait] = useState(false);
  const reset = async () => { setWait(true); setLink("Sending…"); try { await send("/api/account/forgot", { body: { email: c!.email } }); setLink(`We have sent a link to ${c!.email}. It works for 15 minutes.`); } catch (x) { setLink((x as Error).message); setWait(false); } };
  const save = async (e: React.FormEvent) => { e.preventDefault(); if (!f.valid()) return; setBusy(true); const [first_name, ...r] = f.v.name.trim().split(/\s+/);
    try { await me("customers/me", { body: { first_name, last_name: r.join(" "), phone: f.v.tel ? "+91" + f.v.tel : "", company_name: f.v.biz.trim(), metadata: { ...c!.metadata, gstin: f.v.gst || null } } }); await refresh(); toast("Details saved"); } catch { toast("We could not save that. Please try again."); } setBusy(false); };
  return <><h1>Your details</h1><form className="form bx1" noValidate ref={f.ref} onSubmit={save}><label className="f2">Email<input value={c!.email} readOnly disabled /><small className="hp">{emails ? "To change your email, message us on WhatsApp." : "To change your email or password, message us on WhatsApp."}</small></label>{f.field("Full name", "name", { autoComplete: "name" })}{f.field("Mobile number (optional)", "tel", { type: "tel", inputMode: "numeric", autoComplete: "tel-national" })}{f.field("GSTIN (optional)", "gst", { autoCapitalize: "characters" }, "", "Filled in at checkout for GST invoices")}{f.field("Business name (optional)", "biz", { autoComplete: "organization" })}<button className="btn p" style={{ justifySelf: "start" }} disabled={busy}>{busy ? "Saving…" : "Save changes"}</button></form>{emails && <div className="bx1" style={{ marginTop: 20 }}><h2>Password</h2><p className="mut" style={{ margin: "8px 0 16px" }} role="status">{link || "We will email you a link to choose a new password."}</p><button type="button" className="btn o" disabled={wait} onClick={reset}>Change password</button></div>}</>;
}
