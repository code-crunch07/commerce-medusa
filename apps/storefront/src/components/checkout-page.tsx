"use client";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useCallback, useEffect, useRef, useState } from "react";
import { call, CartError, dueOf } from "@/lib/cart-api";
import { complete, desk, EMPTY, getProvider, paying, payWithRazorpay, pinState, placeOf, prepare, clean, RULES, STATES, toMedusa, SYSTEM, type Details } from "@/lib/checkout";
import content from "@/lib/content.json";
import { useFeatures } from "@/lib/features";
import { plural, rs } from "@/lib/format";
import { track } from "@/lib/track";
import { tidyAddress, useAccount } from "./account";
import { Coupon, GiftCard, Points, Steps, Totals, useShipping } from "./cart-parts";
import { useShop } from "./shop";
import { Icon, Mark, Photo } from "./ui";
import { WaLink, ShopName, useDetails } from "./details";

export type Key = Exclude<keyof Details, "gs">;
export const problem = (k: Key, d: Details) => { const v = d[k].trim(); return !v ? (k === "lm" ? "" : "This field is required.") : RULES[k] && !RULES[k][0].test(v) ? RULES[k][1] : ""; };
const SECTIONS: Key[][] = [["tel", "email"], ["name", "a1", "a2", "lm", "pin", "city", "state"]];
const wait = (ms: number) => new Promise((r) => setTimeout(r, ms));

export function CheckoutPage() {
  const { cart, ready, busy, finish } = useShop(), { customer, me, refresh } = useAccount(), router = useRouter(), shipping = useShipping(cart, busy);
  const [d, setD] = useState(desk.draft), [bad, setBad] = useState<Partial<Record<Key, string>>>({}), [auto, setAuto] = useState(""), autoCity = useRef(""), [provider, setProvider] = useState<string>();
  const [stage, setStage] = useState<"" | "work" | "open" | "confirm">(""), [note, setNote] = useState(""), [paid, setPaid] = useState(""), [sold, setSold] = useState(false), [keep, setKeep] = useState(true), filled = useRef(false), [key, setKey] = useState(""), [wide, setWide] = useState(true);
  const form = useRef<HTMLFormElement>(null), lock = useRef(false), gone = useRef(false), test = provider === SYSTEM;
  useEffect(() => { setWide(innerWidth > 960); document.body.classList.add("hs"); getProvider().then(setProvider, () => setProvider("")); return () => document.body.classList.remove("hs"); }, []);

  const { name: shop } = useDetails(), features = useFeatures(), bag = useRef(cart); bag.current = cart ?? bag.current;
  const items = () => (bag.current?.lines ?? []).map((l) => ({ id: l.productId ?? "gift-card", name: l.name, price: l.price, qty: l.qty }));
  const began = useRef(false); useEffect(() => { if (began.current || !cart?.count || cart.done) return; began.current = true; const t = setTimeout(() => track("begin_checkout", items(), { value: bag.current!.total }), 800); return () => clearTimeout(t); }, [cart?.count, cart?.done]);
  const isTest = useRef(false); isTest.current = test;
  const done = useCallback((id: string) => { gone.current = true;
    // Only the end of the order id goes out: the whole id would open the order.
    if (!isTest.current && bag.current?.count) track("purchase", items(), { value: bag.current.total, id: id.slice(-10) });
    paying.set(null); desk.draft = EMPTY; router.replace(`/order/${id}`); setTimeout(finish, 600); }, [router, finish]);
  /** Asks Medusa, which asks Razorpay, whether this cart is paid. */
  const confirm = useCallback(async (id: string, tries: number) => {
    for (let i = 0; i < tries; i++) { if (i) await wait(1500 * i); try { const o = await complete(id); if (o) { done(o); return true; } } catch (e) { if (i === tries - 1) throw e; } }
    return false;
  }, [done]);

  // A reload or a closed tab during payment: find out what happened before asking for money again.
  const id = cart?.id, over = cart?.done;
  useEffect(() => {
    const p = paying.get(); if (!id || (!over && p?.cart !== id) || lock.current) return;
    lock.current = true; setStage("confirm");
    confirm(id, p?.paid ? 3 : 1).then((ok) => { if (!ok) { if (p?.paid) setPaid(p.paid); else paying.set(null); } }, () => { if (p?.paid) setPaid(p.paid); }).finally(() => { lock.current = false; if (!gone.current) setStage(""); });
  }, [id, over, confirm]);
  useEffect(() => { if (ready && !cart?.count && !gone.current) router.replace("/cart"); }, [ready, cart?.count, router]);

  // Signed-in customers start with their saved details; anything already typed stays.
  const use = (a: Partial<Details>) => { const n = { ...desk.draft, ...a }; desk.draft = n; setD(n); setAuto(""); setBad({}); };
  useEffect(() => {
    if (!customer || filled.current) return; filled.current = true; if (desk.draft.a1) return;
    const a = customer.addresses.find((x) => x.def) ?? customer.addresses[0];
    use({ email: desk.draft.email || customer.email, name: customer.name, tel: customer.tel, ...(a ? tidyAddress(a) : {}), gst: customer.gst, biz: customer.biz });
  }, [customer]);
  const isSaved = !!customer?.addresses.some((a) => (["name", "a1", "a2", "pin", "city", "state"] as const).every((k) => a[k].trim() === d[k].trim()));

  const set = (k: keyof Details, v: string | boolean) => {
    const n = { ...d, [k]: v } as Details;
    if (typeof v === "string") (n as Record<string, unknown>)[k] = clean(k, v);
    if (k === "pin") { const s = pinState(n.pin); if (s && (!d.state || d.state === auto)) { n.state = s; setAuto(s); }
      // The town comes a moment later. It fills the box only if it is empty or was filled this way.
      placeOf(n.pin).then((p) => { if (!p) return; const was = autoCity.current; autoCity.current = p.city; setD((c) => { if (c.pin !== n.pin || (c.city.trim() && c.city !== was)) return c; const x = { ...c, city: p.city }; desk.draft = x; return x; }); }); }
    if (k === "state") setAuto("");
    desk.draft = n; setD(n);
    setBad((b) => Object.fromEntries((Object.keys(b) as Key[]).map((x) => [x, problem(x, n)]).filter(([, m]) => m)));
  };
  /** Keeps the email with the cart for the one reminder promised under the field. */
  const kept = useRef(""), keepEmail = () => { const email = d.email.trim(); if (features?.reminders && cart && email !== kept.current && !problem("email", d)) { kept.current = email; call(`/store/carts/${cart.id}`, { body: { email, metadata: { reminder_ok: true } } }).catch(() => { kept.current = ""; }); } };
  const leave = (k: Key) => { keepEmail(); if (d[k]) setBad((b) => ({ ...b, [k]: problem(k, d) })); };
  const field = (label: string, k: Key, o: React.InputHTMLAttributes<HTMLInputElement> = {}, cls = "", help = "") => <label className={cls}>{label}<input name={k} value={d[k]} onChange={(e) => set(k, e.target.value)} onBlur={() => leave(k)} aria-invalid={!!bad[k]} aria-describedby={bad[k] ? `e-${k}` : undefined} required={k !== "lm"} {...o} />{help && <small className="hp">{help}</small>}{bad[k] && <span className="err" id={`e-${k}`}>{bad[k]}</span>}</label>;

  // From the shopping helper: the details are filled in, so the payment window opens by itself. Orders without a payment still need a press.
  const open = !!cart?.count && !stage && !busy && !paid && !!shipping && !!provider && !test && dueOf(cart, shipping.amount) > 0;
  useEffect(() => { if (!open || !desk.pay) return; desk.pay = false; form.current?.requestSubmit(); }, [open]);
  useEffect(() => () => { desk.pay = false; }, []);

  if (!ready || !cart?.count || (cart.done && !paid)) return <div className="w ch" style={{ minHeight: "60vh" }}><Steps n={1} /><h1>Checkout</h1><p className="mut" role="status">{stage ? "Confirming your order…" : "Loading…"}</p></div>;
  if (paid) return <div className="w ch" style={{ minHeight: "60vh" }}><Steps n={1} /><div className="paidx" role="status">{sold ? <><h1>An item sold out while you were paying</h1><p>Your order was not placed. Message us and we will refund your payment or suggest another product.</p></> : <><h1>We have your payment</h1><p>Your order is taking longer than usual to confirm. You do not need to pay again.</p></>}<p>Payment reference: <b>{paid}</b></p>
    <div className="row">{!sold && <button className="btn p" disabled={!!stage} onClick={async () => { setStage("confirm"); await confirm(cart.id, 2).catch(() => {}); if (!gone.current) setStage(""); }}>{stage ? "Checking…" : "Check again"}</button>}<WaLink className="btn o" text={`I paid for an order and it is not confirmed yet. Payment reference ${paid}.`}><Icon n="chat" />WhatsApp us</WaLink></div></div></div>;

  const due = dueOf(cart, shipping?.amount), nothing = due <= 0, off = !!stage || busy || !shipping || !provider;
  const submit = async (e: React.FormEvent) => {
    e.preventDefault(); if (off || lock.current) return;
    const keys = [...SECTIONS.flat(), ...(d.gs ? (["gst", "biz"] as Key[]) : [])], errs = Object.fromEntries(keys.map((k) => [k, problem(k, d)]).filter(([, m]) => m));
    setBad(errs); const first = keys.find((k) => errs[k]); if (first) return (form.current!.elements.namedItem(first) as HTMLElement).focus();
    lock.current = true; setNote(""); setStage("work"); let payment = "", asked = false;
    try {
      if (customer) await me(`carts/${cart.id}/customer`, { method: "POST" });
      const { total, session } = await prepare(cart.id, d, shipping!.id, provider!, !!cart.credit || cart.digital);
      if (Math.abs(total - due) > 0.01) return setNote(`The total is now ${rs(total)}. Please check your cart, then try again.`);
      setKey(session?.data.key ?? "");
      // Saving an address is a convenience, so a problem here must not stop the order.
      if (customer && keep && !isSaved) await me("customers/me/addresses", { body: toMedusa(d, !customer.addresses.length) }).then(refresh, () => {});
      paying.set({ cart: cart.id });
      if (session && !test) {
        setStage("open"); asked = true; payment = (await payWithRazorpay(shop, session, d)) ?? "";
        if (payment) paying.set({ cart: cart.id, paid: payment });
      }
      setStage("confirm");
      // Also checked after the window is closed, in case a UPI payment went through just before.
      if (await confirm(cart.id, payment ? 4 : 1)) return;
      if (payment) setPaid(payment); else if (!session) { paying.set(null); setNote("We could not place your order. Please try again, or message us on WhatsApp."); } else { paying.set(null); setNote("We have not received a payment, so no order was placed. Your cart is saved and you can try again."); }
    } catch (err) {
      const stock = err instanceof CartError && /inventory|stock/i.test(err.message), card = err instanceof CartError && /gift card|cart has changed/i.test(err.message) ? err.message : "";
      if (payment) { setSold(stock); return setPaid(payment); }
      setNote(card && !asked ? card : asked ? "We could not check your payment. If money was taken, message us on WhatsApp before paying again." : stock ? "An item in your cart has just sold out. Remove it to continue." : "We could not start the payment. You have not been charged. Please try again, or message us on WhatsApp.");
    } finally { lock.current = false; if (!gone.current) setStage(""); }
  };
  const label = stage === "work" ? "Getting ready…" : stage === "open" ? "Waiting for payment…" : stage === "confirm" ? "Confirming your order…" : nothing ? "Place order" : test ? "Place test order" : `Pay ${rs(due)}`;
  const Head = ({ n, t }: { n: number; t: string }) => { const ok = SECTIONS[n - 1]?.every((k) => !problem(k, d)); return <h2><i>{ok ? <Icon n="ok" /> : n}</i>{t}</h2>; };
  const ok = (n: number) => `sec${SECTIONS[n]?.every((k) => !problem(k, d)) ? " ok" : ""}`;
  return <>
    <div className="w ch"><Steps n={1} /><h1>Checkout</h1><p className="mut">{customer ? <>Signed in as {customer.email}.</> : <>You are ordering as a guest. <Link className="lk" href="/account?next=/checkout">Log in</Link> to use saved addresses.</>}</p></div>
    <form className="w cart co" id="co" ref={form} noValidate onSubmit={submit}><div>
      <section className={ok(0)}>{Head({ n: 1, t: "Contact" })}<div className="form">{field("Mobile number", "tel", { type: "tel", inputMode: "numeric", autoComplete: "tel-national" }, "", "So the courier can reach you")}{field("Email", "email", { type: "email", autoComplete: "email" }, "", features?.reminders ? "For your invoice. We send one reminder if you do not finish." : "For your invoice")}</div></section>
      <section className={ok(1)}>{Head({ n: 2, t: cart.digital ? "Your address" : "Delivery address" })}{customer && customer.addresses.length > 1 && <div className="tabs svd" role="group" aria-label="Saved addresses">{customer.addresses.map((a) => <button type="button" key={a.id} className="chip" aria-pressed={a.a1 === d.a1 && a.pin === d.pin && a.name === d.name} onClick={() => use(tidyAddress(a))}>{a.name}, {a.a1}, {a.pin}</button>)}</div>}<div className="form">{field("Full name", "name", { autoComplete: "name" }, "f2")}{field("Flat, house or building", "a1", { autoComplete: "address-line1" }, "f2")}{field("Area and street", "a2", { autoComplete: "address-line2" }, "f2")}{field("Landmark (optional)", "lm", {}, "f2")}{field("Pincode", "pin", { inputMode: "numeric", autoComplete: "postal-code" })}{field("City", "city", { autoComplete: "address-level2" })}
        <label className="f2">State<select name="state" required autoComplete="address-level1" value={d.state} aria-invalid={!!bad.state} onChange={(e) => set("state", e.target.value)}><option value="">Select state</option>{STATES.map((s) => <option key={s}>{s}</option>)}</select><small className="hp" role="status">{auto && d.state === auto ? "Filled in from your pincode. Change it if it is wrong." : ""}</small>{bad.state && <span className="err">{bad.state}</span>}</label></div>
        {customer && !isSaved && <label className="ck gx"><input type="checkbox" checked={keep} onChange={(e) => setKeep(e.target.checked)} /><span><b>Save this address</b>Use it again next time</span></label>}
        <label className="ck gx"><input type="checkbox" name="gs" checked={d.gs} onChange={(e) => set("gs", e.target.checked)} /><span><b>I need a GST invoice</b>Claim input tax credit for your business</span></label>{d.gs && <div className="form" style={{ marginTop: 16 }}>{field("GSTIN", "gst", { maxLength: 15, autoCapitalize: "characters" })}{field("Business name", "biz", { autoComplete: "organization" })}</div>}</section>
      <section className="sec">{Head({ n: 3, t: "Payment" })}{nothing ? <div className="pay2"><Icon n="gift" /><div><b>Your gift card covers this order</b><p>There is nothing more to pay.</p></div></div> : test ? <div className="pay2"><Icon n="lock" /><div><b>Online payment is not connected yet</b><p>This places a test order. No payment is taken.</p></div></div>
        : <div className="pay2"><Icon n="lock" /><div><b className="rzt">Pay securely with <Mark html={content.marks.razorpay} /></b><p>You choose how to pay in the next window. <ShopName /> never sees your card or UPI details.</p><ul className="pms" aria-label="Payment methods">{content.marks.payments.map((h, i) => <li key={i} dangerouslySetInnerHTML={{ __html: h }} />)}</ul>{key.startsWith("rzp_test_") && <p><b>Test mode.</b> No real money is taken.</p>}</div></div>}</section>
      {(note || provider === "" || shipping === null) && <p className="cerr" role="alert">{note || "We could not load delivery and payment options. Reload the page to try again."}</p>}
      <button className="btn p full bigp" disabled={off}><Icon n="lock" /><span aria-live="polite">{label}</span></button><p className="note">By placing this order you accept our <Link href="/help/terms-and-conditions">terms</Link> and <Link href="/help/returns">return policy</Link>.</p></div>
      <aside className="sum"><details id="od" open={wide} onToggle={(e) => setWide(e.currentTarget.open)}><summary><h2>Order summary</h2><span className="ods">{plural(cart.count, "item")}, <b>{rs(due)}</b></span><Icon n="down" /></summary><Lines l={cart.lines.map((l) => ({ ...l, total: l.price * l.qty }))} /><Link className="lk" href="/cart">Edit cart</Link><fieldset disabled={!!stage} style={{ display: "contents" }}><div id="cb2"><Points /><Coupon /><GiftCard shipping={shipping} /><Totals cart={cart} shipping={shipping} /></div></fieldset></details>
        <ul className="ass">{cart.digital ? <li><Icon n="gift" />You get the code right after you pay</li> : <><li><Icon n="truck" />Usually arrives in 1 to 5 business days</li><li><Icon n="back" />7-day returns</li></>}<li><Icon n="chat" /><WaLink>Need help? WhatsApp us</WaLink></li></ul></aside></form>
    <div className="stick"><span className="price">{rs(due)}</span><button className="btn p" form="co" disabled={off}>{stage ? "Please wait…" : nothing ? "Place order" : test ? "Place test order" : "Pay now"}</button></div>
  </>;
}
export const Lines = ({ l }: { l: { id: string; name: string; option: string; image: string | null; qty: number; total: number }[] }) => <ul className="oi">{l.map((i) => <li key={i.id}><span className="oim"><Photo src={i.image} /><b>{i.qty}</b></span><span>{i.name}{i.option && <small>{i.option}</small>}</span><span>{rs(i.total)}</span></li>)}</ul>;
