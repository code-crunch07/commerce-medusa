"use client";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { call, CartError, dueOf } from "@/lib/cart-api";
import { clean, desk, pinState, placeOf, STATES, type Details } from "@/lib/checkout";
import content from "@/lib/content.json";
import { rs } from "@/lib/format";
import { track } from "@/lib/track";
import { tidyAddress, useAccount } from "./account";
import { useShipping } from "./cart-parts";
import { problem, type Key } from "./checkout-page";
import { useDetails, useKind, WaLink } from "./details";
import { useShop } from "./shop";
import { Icon, Mark, Photo } from "./ui";

/* The shopping helper: Claude chooses what to show, everything on the cards comes from the shop. Only a yes from the customer changes the cart, and only the customer pays. */
type Variant = { id: string; price: number; mrp: number; attrs: Record<string, string>; image: string | null };
type Card = { id: string; handle: string; name: string; image: string | null; facts: string; options: { name: string; values: string[] }[]; variants: Variant[]; why?: string };
type Offer = Card & { choices: { name: string; value: string }[]; /** Done with: added, or left for another one */ over?: string };
type Msg = { me?: true; text?: string; show?: Card[]; offer?: Offer; added?: string; link?: string | null; person?: true; step?: "address" | "review" };
type Reply = { chat: string; say: string; next: "none" | "add" | "delivery" | "person"; link: string | null; replies: string[]; show: Card[]; offer: Offer | null };
const KEY = "etzin_helper", NEED: Key[] = ["tel", "email", "name", "a1", "a2", "pin", "city", "state"];
const LINKS: Record<string, [string, string]> = { track: ["Track your order", "/track"], returns: ["How returns work", "/help/returns"], shipping: ["Shipping details", "/help/shipping"], payments: ["Payment details", "/help/payments"], contact: ["Contact us", "/contact"] };
const from = (c: Card) => { const l = c.variants.map((v) => v.price), lo = Math.min(...l); return (lo < Math.max(...l) ? "From " : "") + rs(lo); };
const start = (o: Offer) => Object.fromEntries(o.options.flatMap((x) => { const c = o.choices.find((y) => y.name === x.name)?.value ?? (x.values.length === 1 ? x.values[0] : ""); return c ? [[x.name, c]] : []; }));
const find = (o: Card, pick: Record<string, string>) => o.variants.find((v) => o.options.every((x) => v.attrs[x.name] === pick[x.name]));

export function Helper({ hello, gone }: { hello: string; /** Hands an unanswered question to the simple chat */ gone: (question: string) => void }) {
  const { name } = useDetails(), kind = useKind(), { cart, add, busy } = useShop(), { customer } = useAccount(), router = useRouter(), path = usePathname();
  const [open, setOpen] = useState(false), [log, setLog] = useState<Msg[]>([]), [id, setId] = useState<string | null>(null), [wait, setWait] = useState(false), [quick, setQuick] = useState<string[]>([]), [pick, setPick] = useState<Record<string, string>>({}), [miss, setMiss] = useState("");
  const box = useRef<HTMLDivElement>(null), btn = useRef<HTMLButtonElement>(null), input = useRef<HTMLInputElement>(null), close = useRef<HTMLButtonElement>(null), chat = useRef<string | null>(null), loaded = useRef(false);
  const put = (...m: Msg[]) => setLog((l) => [...l.map((x) => (x.step ? { ...x, step: undefined } : x)).filter((x) => x.me || x.text || x.show || x.offer || x.added), ...m]);
  // A reload keeps the chat for as long as the tab is open. The delivery form is not part of it.
  useEffect(() => { try { const s = JSON.parse(sessionStorage.getItem(KEY) || "null"); if (s?.id) { chat.current = s.id; setId(s.id); setLog(s.log); setPick(s.pick ?? {}); } } catch { /* start fresh */ } loaded.current = true; }, []);
  useEffect(() => { if (loaded.current && id) try { sessionStorage.setItem(KEY, JSON.stringify({ id, pick, log: log.slice(-40).map((m) => ({ ...m, step: undefined })) })); } catch { /* private mode */ } }, [log, id, pick]);
  useEffect(() => { const f = () => document.body.classList.toggle("scr", scrollY > 240); f(); addEventListener("scroll", f, { passive: true }); return () => removeEventListener("scroll", f); }, []);
  useEffect(() => { const b = box.current, l = b?.lastElementChild as HTMLElement | null; if (b && l) b.scrollTop = log.at(-1)?.me || wait ? b.scrollHeight : Math.max(0, l.offsetTop - 12); }, [log, wait, open]);
  const toggle = (o: boolean) => { setOpen(o); document.body.classList.toggle("chon", o); setTimeout(() => (o ? (innerWidth > 720 ? input.current : close.current) : btn.current)?.focus()); };
  const again = () => { chat.current = null; setId(null); setLog([]); setQuick([]); setPick({}); try { sessionStorage.removeItem(KEY); } catch { /* private mode */ } input.current?.focus(); };

  const did = (what: "chose" | "added" | "review", o?: Card, option = "", cartId?: string) => { if (chat.current) call("/store/assistant", { body: { chat: chat.current, did: { what, product: o?.handle, option, cart: cartId } } }).catch(() => {}); };
  const current = [...log].reverse().find((m) => m.offer)?.offer, offer = current && !current.over ? current : undefined;
  const finish = (over: string) => setLog((l) => { const i = l.findLastIndex((m) => m.offer); return l.map((m, n) => (n === i ? { ...m, offer: { ...m.offer!, over } } : m)); });
  const show = (o: Offer) => { setPick(start(o)); setMiss(""); };
  const yes = async (o: Offer, chosen: Record<string, string>) => {
    const v = find(o, chosen); if (!v) { setMiss(o.options.find((x) => !chosen[x.name])?.name ?? "this option"); return; }
    setWait(true); const ok = await add(v.id); setWait(false); if (!ok) return put({ text: "I could not add it. It may have just sold out. Try another size or option." });
    const option = o.options.map((x) => chosen[x.name]).join(", "); track("add_to_cart", [{ id: o.id, name: o.name, price: v.price, qty: 1 }]);
    finish("Added to your cart"); put({ added: `${o.name}${option ? `, ${option}` : ""}` });
    try { did("added", o, option, localStorage.getItem("etzin_cart") ?? undefined); } catch { /* private mode */ }
  };
  const deliver = () => path === "/checkout" && cart?.count ? (put({ text: "The checkout is open on this page. Fill in your details there." }), innerWidth <= 720 && toggle(false)) : put(cart?.count ? { text: cart.digital ? "Where should we send the invoice? I will fill in the checkout for you." : "Where should we deliver it? I will fill in the checkout for you.", step: "address" } : { text: "Your cart is still empty. Tell me what you are looking for." });

  const ask = async (text: string) => {
    if (wait || !text) return; setQuick([]); setMiss(""); put({ me: true, text }); setWait(true);
    try {
      const r = (await call("/store/assistant", { body: { chat: chat.current, text } })) as Reply; chat.current = r.chat; setId(r.chat); setWait(false);
      if (r.next === "add" && r.offer) {
        const same = offer?.handle === r.offer.handle, o = same ? offer! : r.offer, chosen = { ...(same ? pick : {}), ...start({ ...o, choices: r.offer.choices }) }, ready = !!find(o, chosen); setPick(chosen);
        if (!same) put({ text: ready ? r.say : "Choose your option first, then I will add it.", offer: r.offer });
        if (!ready) { if (same) put({ text: "Choose your option first, then I will add it.", offer: { ...o, over: undefined } }); return setMiss(o.options.find((x) => !chosen[x.name])?.name ?? ""); }
        return void (await yes(o, chosen));
      }
      put({ text: r.say, link: r.link, ...(r.show.length ? { show: r.show } : {}), ...(r.offer ? { offer: r.offer } : {}), ...(r.next === "person" ? { person: true as const } : {}) }); setQuick(r.replies); if (r.offer) show(r.offer);
      if (r.next === "delivery") deliver();
    } catch (e) {
      setWait(false); if (e instanceof CartError && e.status === 429) return put({ text: "That is a lot of messages. Please wait a few minutes, or message us on WhatsApp.", person: true });
      if (e instanceof CartError && e.status < 500 && e.status !== 404 && !/resting/.test(e.message)) return put({ text: "I did not catch that. Please try again." });
      if (!(e instanceof CartError)) { setQuick([text]); return put({ text: "I lost the connection. Please send that again." }); } gone(text);
    }
  };
  const like = (c: Card) => { const o: Offer = { ...c, choices: [] }; setQuick([]); put({ me: true, text: `I like the ${c.name}` }, { text: o.options.some((x) => x.values.length > 1) ? "Good choice. Choose your option, then I will add it." : "Good choice. Shall I add it to your cart?", offer: o }); show(o); did("chose", c); };
  const step = log.at(-1)?.step, last = log.length - 1, stage = step === "review" ? 2 : step ? 1 : 0;
  const link = (l: string) => { const [t, h] = l === "size_guide" ? ["Open the size guide", kind.sizeGuide ? `/guides/${kind.sizeGuide}` : "/guides"] : LINKS[l] ?? ["Contact us", "/contact"]; return <Link className="lk" href={h}>{t}</Link>; };
  const pay = () => { desk.pay = Date.now(); toggle(false); router.push("/checkout"); };

  return (
    <div id="chat">
      <button id="cbt" ref={btn} aria-label={open ? "Close shopping helper" : "Open shopping helper"} aria-expanded={open} aria-controls="cpn" onClick={() => toggle(!open)}><i className="co1"><Mark html={content.marks.bot} /></i><i className="cx1"><Icon n="x" /></i><span>Help me choose</span></button>
      <div id="cpn" className="hlp" role="dialog" aria-label={`${name} shopping helper`} hidden={!open} onKeyDown={(e) => e.key === "Escape" && toggle(false)} onClick={(e) => { if (innerWidth <= 720 && (e.target as HTMLElement).closest('a[href^="/"]')) toggle(false); }}>
        <header><div><b>{name}</b><span>Shopping helper (AI)</span></div>{log.length > 0 && <button className="hag" onClick={again}>Start again</button>}<button className="x" ref={close} aria-label="Close" onClick={() => toggle(false)}><Icon n="x" /></button></header>
        <ol className="hst" aria-label="Progress">{["Choose", "Delivery", "Payment"].map((t, i) => <li key={t} className={i <= stage ? "on" : ""} aria-current={i === stage ? "step" : undefined}>{t}</li>)}</ol>
        <div id="clg" ref={box} role="log" aria-live="polite" tabIndex={0} aria-label="Messages">
          {!log.length && <div className="hhi"><h2>{hello}</h2><p>Tell me who it is for, your budget and what you like. I will show you what is in stock.</p><div>{kind.setups.slice(0, 4).map(([t]) => <button key={t} className="hbt" onClick={() => ask(kind.setupTitle === "Occasion" ? `Something for ${t === "Everyday" ? "every day" : t.toLowerCase()}` : `${t} setup`)}>{t}</button>)}</div><p className="hsm">I add things to your cart only after you say yes, and you always pay by yourself. This is an AI, so check the details before you order. The shop can read this chat.</p></div>}
          {log.map((m, i) => m.me ? <div key={i} className="me">{m.text}</div> : <div key={i} className="hms">
            {m.text && <p>{m.text}</p>}{m.link && link(m.link)}
            {m.show?.map((c) => <article key={c.handle} className="hpc"><Link href={`/products/${c.handle}`} tabIndex={-1} aria-hidden><Photo src={c.image} /></Link><div><Link href={`/products/${c.handle}`}><b>{c.name}</b></Link><p>{c.why || c.facts}</p><span className="hpr">{from(c)}</span><button className="hbt" disabled={wait} onClick={() => like(c)}>I like this one</button></div></article>)}
            {m.offer && (m.offer === offer ? <Ask o={offer} pick={pick} miss={miss} wait={wait || busy} set={(k, v) => { setPick({ ...pick, [k]: v }); setMiss(""); }} yes={() => yes(offer, pick)} /> : <p className="hsm">{m.offer.name}{m.offer.over ? `: ${m.offer.over.toLowerCase()}` : ""}</p>)}
            {m.added && <><div className="had"><Icon n="ok" /><span><b>Added to your cart</b>{m.added}</span></div>{i === last && <div className="hbs"><button className="btn p" onClick={deliver}>Order now</button><button className="hbt" onClick={() => { put({ text: "Of course. What else would you like to see?" }); input.current?.focus(); }}>Keep looking</button></div>}</>}
            {m.person && <WaLink className="hbt" text="I was talking to the shopping helper and would like to ask something."><Icon n="chat" />Ask us on WhatsApp</WaLink>}
            {m.step === "address" && <Address done={() => { did("review"); put({ step: "review" }); }} />}
            {m.step === "review" && <Review edit={() => put({ step: "address" })} pay={pay} close={() => { if (innerWidth <= 720) toggle(false); }} />}
          </div>)}
          {wait && <div className="hms"><p className="hwt" role="status"><span className="sr">Looking</span><i /><i /><i /></p></div>}
        </div>
        {quick.length > 0 && !wait && <div className="hqk">{quick.map((t) => <button key={t} className="hbt" onClick={() => ask(t)}>{t}</button>)}</div>}
        <form id="cfm" onSubmit={(e) => { e.preventDefault(); const v = input.current!.value.trim(); if (wait || !v) return; input.current!.value = ""; ask(v); }}><input ref={input} aria-label="Your message" placeholder={customer ? `What would you like, ${customer.name.split(" ")[0]}?` : "Type what you want"} autoComplete="off" maxLength={300} /><button className="btn p" aria-label="Send" disabled={wait}><Icon n="right" /></button></form>
      </div>
    </div>
  );
}
/** One product to say yes to, with its options. */
function Ask({ o, pick, miss, wait, set, yes }: { o: Offer; pick: Record<string, string>; miss: string; wait: boolean; set: (k: string, v: string) => void; yes: () => void }) {
  const kind = useKind(), v = find(o, pick), many = o.options.filter((x) => x.values.length > 1);
  // Sizes that are sold out in the chosen metal or colour cannot be picked.
  const can = (k: string, x: string) => o.variants.some((y) => y.attrs[k] === x && o.options.every((z) => z.name === k || !pick[z.name] || o.options.indexOf(z) > o.options.findIndex((q) => q.name === k) || y.attrs[z.name] === pick[z.name]));
  const none = many.length > 0 && many.every((x) => pick[x.name]) && !v;
  return <div className="hof"><Link href={`/products/${o.handle}`}><Photo src={v?.image ?? o.variants.find((x) => Object.entries(pick).some(([k, y]) => x.attrs[k] === y))?.image ?? o.image} /></Link>
    <div className="hoh"><b>{o.name}</b><span>{v ? rs(v.price) : from(o)}</span></div>{o.facts && <p className="hsm">{o.facts}</p>}
    {many.map((x) => <fieldset key={x.name}><legend>{x.name}{miss === x.name && <span className="err" role="alert"> Choose one first</span>}</legend><div className="hsz">{x.values.map((y) => <button key={y} type="button" aria-pressed={pick[x.name] === y} disabled={!can(x.name, y)} onClick={() => set(x.name, y)}>{y}</button>)}</div></fieldset>)}
    {none && <p className="err" role="alert">That combination is sold out. Choose another one.</p>}
    <button className="btn p full" disabled={wait || none} onClick={yes}>{v ? `Yes, add for ${rs(v.price)}` : "Yes, add to cart"}</button>
    {kind.sizeGuide && many.some((x) => kind.sizes.includes(x.name)) && <Link className="lk" href={`/guides/${kind.sizeGuide}`}>Help with the size</Link>}</div>;
}
/** The same details as at checkout. They stay in this browser until the order is placed, and are never sent to the AI. */
function Address({ done }: { done: () => void }) {
  const { customer } = useAccount(), [d, setD] = useState<Details>(desk.draft), [bad, setBad] = useState<Partial<Record<Key, string>>>({}), form = useRef<HTMLFormElement>(null), town = useRef("");
  const save = (n: Details) => { desk.draft = n; setD(n); };
  useEffect(() => { if (!customer || desk.draft.a1) return; const a = customer.addresses.find((x) => x.def) ?? customer.addresses[0]; save({ ...desk.draft, email: desk.draft.email || customer.email, name: customer.name, tel: customer.tel, ...(a ? tidyAddress(a) : {}), gst: customer.gst, biz: customer.biz }); }, [customer]);
  const set = (k: Key, v: string) => {
    const n = { ...desk.draft, [k]: clean(k, v) };
    if (k === "pin") { const s = pinState(n.pin); if (s) n.state = s; placeOf(n.pin).then((p) => { const c = desk.draft; if (!p || c.pin !== n.pin || (c.city.trim() && c.city !== town.current)) return; town.current = p.city; save({ ...c, city: p.city }); }); }
    save(n); setBad((b) => Object.fromEntries((Object.keys(b) as Key[]).map((x) => [x, problem(x, n)]).filter(([, m]) => m)));
  };
  const f = (label: string, k: Key, o: React.InputHTMLAttributes<HTMLInputElement> = {}, cls = "f2") => <label className={cls}>{label}<input name={k} value={d[k]} onChange={(e) => set(k, e.target.value)} aria-invalid={!!bad[k]} aria-describedby={bad[k] ? `h-${k}` : undefined} {...o} />{bad[k] && <span className="err" id={`h-${k}`}>{bad[k]}</span>}</label>;
  const go = (e: React.FormEvent) => { e.preventDefault(); const l = Object.fromEntries(NEED.map((k) => [k, problem(k, d)]).filter(([, m]) => m)), first = NEED.find((k) => l[k]); setBad(l); if (first) return (form.current!.elements.namedItem(first) as HTMLElement).focus(); done(); };
  return <form className="hfo form" ref={form} noValidate onSubmit={go}>
    {customer && customer.addresses.length > 1 && <div className="hqk f2" role="group" aria-label="Saved addresses">{customer.addresses.map((a) => <button type="button" key={a.id} className="hbt" aria-pressed={a.a1 === d.a1 && a.pin === d.pin && a.name === d.name} onClick={() => save({ ...desk.draft, ...tidyAddress(a) })}>{a.name}, {a.a1}, {a.pin}</button>)}</div>}
    {f("Mobile number", "tel", { type: "tel", inputMode: "numeric", autoComplete: "tel-national" })}{f("Email", "email", { type: "email", autoComplete: "email" })}{f("Full name", "name", { autoComplete: "name" })}{f("Flat, house or building", "a1", { autoComplete: "address-line1" })}{f("Area and street", "a2", { autoComplete: "address-line2" })}{f("Pincode", "pin", { inputMode: "numeric", autoComplete: "postal-code" }, "")}{f("City", "city", { autoComplete: "address-level2" }, "")}
    <label className="f2">State<select name="state" autoComplete="address-level1" value={d.state} aria-invalid={!!bad.state} onChange={(e) => set("state", e.target.value)}><option value="">Select state</option>{STATES.map((s) => <option key={s}>{s}</option>)}</select>{bad.state && <span className="err">{bad.state}</span>}</label>
    <button className="btn p full f2">Check my order</button><p className="hsm f2">These details are not sent to the AI.</p></form>;
}
/** The whole order once more, before the payment page. */
function Review({ edit, pay, close }: { edit: () => void; pay: () => void; close: () => void }) {
  const { cart, busy, closeCart } = useShop(), shipping = useShipping(cart, busy), d = desk.draft; if (!cart?.count) return <p>Your cart is empty.</p>;
  const due = dueOf(cart, shipping?.amount), row = (a: string, b: string) => <div className="hrw"><span>{a}</span><span>{b}</span></div>;
  return <div className="hrv"><h2>Is Everything Right?</h2>
    <div>{cart.lines.map((l) => <div key={l.id} className="hli"><Photo src={l.image} /><span><b>{l.name}</b>{[l.option, `Quantity ${l.qty}`].filter(Boolean).join(", ")}</span><span>{rs(l.price * l.qty)}</span></div>)}<Link className="lk" href="/cart" onClick={closeCart}>Change the cart</Link></div>
    <div><p><b>{cart.digital ? "Invoice for" : "Deliver to"} {d.name}</b><br />{[d.a1, d.a2, d.city].filter(Boolean).join(", ")} {d.pin}<br />{d.tel}, {d.email}</p><button className="lk" onClick={edit}>Change the address</button></div>
    <div>{cart.discount > 0 && row("Discount", `-${rs(cart.discount)}`)}{cart.gift && cart.gift.price > 0 && row("Gift wrap", rs(cart.gift.price))}{!cart.digital && row("Delivery", shipping ? (shipping.amount ? rs(shipping.amount) : "Free") : shipping === null ? "Shown at checkout" : "…")}<div className="hrw tot"><span>Total, with GST</span><span>{rs(due)}</span></div></div>
    <button className="btn p full" disabled={busy || shipping === undefined} onClick={pay}><Icon n="lock" />Go to payment, {rs(due)}</button><Link className="lk" href="/checkout" onClick={close}>Add a GST invoice or a code first</Link>
    <p className="hsm">You pay on the secure Razorpay page. I never ask for your card, UPI PIN or OTP.</p></div>;
}
