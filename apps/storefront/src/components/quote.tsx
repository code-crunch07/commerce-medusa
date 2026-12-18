"use client";
import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import { call, CartError } from "@/lib/cart-api";
import { waLink } from "@/lib/details";
import { useEmails } from "@/lib/features";
import { plural, rs } from "@/lib/format";
import type { CardProduct, QuoteProduct } from "@/lib/types";
import { useAccount } from "./account";
import { useForm } from "./form";
import { useShop } from "./shop";
import { Icon, Photo } from "./ui";
import { WaLink, useDetails } from "./details";

type Item = QuoteProduct & { qty: number };
type Start = { handle: string; name: string };
const KEY = "etzin_quote", MAX = 50;
const saved = (): [string, number][] => { try { const l = JSON.parse(localStorage.getItem(KEY) || "[]"); return Array.isArray(l) ? l.filter((x) => Array.isArray(x) && typeof x[0] === "string" && x[1] > 0).slice(0, MAX) : []; } catch { return []; } };
const details = async (ids: string[]): Promise<QuoteProduct[]> => { if (!ids.length) return []; const r = await fetch(`/api/quote?ids=${ids.map(encodeURIComponent).join(",")}`); if (!r.ok) throw new Error(); return r.json(); };
const whole = (v: string) => Math.max(1, Math.min(99999, Math.round(+v) || 1));

export function Quote({ start }: { start: Start[] }) {
  const shop = useDetails();
  const { cart, toast } = useShop(), { customer } = useAccount(), emails = useEmails();
  const [list, setList] = useState<Item[]>([]), [ready, setReady] = useState(false), [busy, setBusy] = useState(false), [err, setErr] = useState(""), [done, setDone] = useState<{ number: number; email: string } | null>(null);
  const f = useForm<Record<string, string>>({ name: "", co: "", email: "", tel: "", pin: "", gst: "", m: "" }, ["gst", "m"]), { fill } = f, trap = useRef<HTMLInputElement>(null), box = useRef<HTMLDivElement>(null), next = useRef("");
  // After adding a product, go straight to its quantity.
  useEffect(() => { if (!next.current) return; const i = box.current?.querySelector<HTMLInputElement>(`[data-q="${next.current}"]`); next.current = ""; i?.focus(); i?.select(); }, [list]);

  const add = async (wanted: [string, number][], focus = false) => {
    try {
      const found = await details(wanted.map(([id]) => id));
      setErr(""); if (focus) next.current = found[0]?.variantId ?? "";
      setList((l) => {
        const n = [...l];
        for (const p of found) {
          const qty = wanted.find(([id]) => id === p.variantId || id === p.handle)?.[1] ?? 10;
          if (!n.some((x) => x.variantId === p.variantId) && n.length < MAX) n.push({ ...p, qty });
        }
        return n;
      });
    } catch { toast("We could not add that. Check your connection and try again."); }
  };
  const first = useRef(add); first.current = add;
  // The list is kept in this browser, so opening a product page does not lose it. "Request a quote" on a product adds that product.
  useEffect(() => { const p = new URLSearchParams(location.search).get("p"), l = saved(); if (p) history.replaceState(history.state, "", location.pathname); first.current(p ? [...l, [p, 10]] : l).finally(() => setReady(true)); }, []);
  useEffect(() => { if (ready) try { if (list.length) localStorage.setItem(KEY, JSON.stringify(list.map((x) => [x.variantId, x.qty]))); else localStorage.removeItem(KEY); } catch { /* private mode */ } }, [list, ready]);
  useEffect(() => {
    if (!customer) return;
    const a = customer.addresses.find((x) => x.def) ?? customer.addresses[0];
    fill({ name: customer.name, co: customer.biz, email: customer.email, tel: customer.tel, pin: a?.pin ?? "", gst: customer.gst });
  }, [customer, fill]);

  const inCart = (cart?.lines ?? []).filter((l) => !list.some((x) => x.variantId === l.variantId)), units = list.reduce((s, x) => s + x.qty, 0);
  const change = (id: string, x: Partial<Item>) => setList((l) => l.map((i) => (i.variantId === id ? { ...i, ...x } : i)));
  const label = (x: Item) => x.options.find((o) => o.id === x.variantId)?.label ?? "", price = (x: Item) => x.options.find((o) => o.id === x.variantId)?.price ?? 0;
  const message = () => ["Hi Etzin, I would like a quote.", ...list.map((x) => `${x.qty} x ${x.name}${label(x) ? ` (${label(x)})` : ""}`), f.v.co && `Company: ${f.v.co.trim()}`, f.v.pin && `Pincode: ${f.v.pin}`, f.v.m.trim()].filter(Boolean).join("\n");

  const submit = async (e: React.FormEvent) => {
    e.preventDefault(); if (busy) return; setErr("");
    const ok = f.valid();
    if (!list.length && !f.v.m.trim()) return setErr("Add a product, or describe what you need in the message box.");
    if (!ok) return;
    setBusy(true);
    try {
      const { quote } = await call("/store/quotes", { body: { name: f.v.name, company: f.v.co, email: f.v.email, phone: f.v.tel, pincode: f.v.pin, gstin: f.v.gst, message: f.v.m, website: trap.current?.value ?? "", items: list.map((x) => ({ variant_id: x.variantId, quantity: x.qty })) } });
      setDone({ number: quote.number, email: f.v.email.trim() }); setList([]);
      setTimeout(() => document.getElementById("qs")?.scrollIntoView());
    } catch (x) {
      const s = x instanceof CartError ? x.status : 0;
      setErr(s === 429 ? "You have sent several requests. Please wait 15 minutes, or message us on WhatsApp." : s === 404 || s === 400 ? (x as Error).message : "We could not send your request. Please try again, or send it on WhatsApp.");
    }
    setBusy(false);
  };

  if (done) return <div className="bx1 qdone" role="status"><h2>We have your request</h2><p>Request number: <b>{done.number}</b></p><p>We will check your list and reply with a price and delivery date.{emails && ` We are also sending a copy to ${done.email}.`}</p><div className="row"><Link className="btn p" href="/products">Keep shopping</Link><button className="btn o" onClick={() => { setDone(null); f.set("m", ""); }}>Start another quote</button><WaLink className="btn o" text={`Hi Etzin, I have a question about quote request ${done.number}.`}><Icon n="chat" />WhatsApp us</WaLink></div></div>;
  return <div className="qb" ref={box}><div className="bx1"><h3>1. What do you need?</h3><Find onAdd={(h) => add([[h, 10]], true)} />
    <div id="ql">{list.length ? <><ul className="qu">{list.map((x) => <li key={x.variantId}><Photo src={x.image} /><span><Link href={`/products/${x.handle}`}>{x.name}</Link><small>Online price {rs(price(x))} each</small>
      {x.options.length > 1 && <select aria-label={`Option of ${x.name}`} value={x.variantId} onChange={(e) => { if (list.some((i) => i.variantId === e.target.value)) toast("That option is already on your list."); else change(x.variantId, { variantId: e.target.value }); }}>{x.options.map((o) => <option key={o.id} value={o.id}>{o.label}</option>)}</select>}</span>
      <Qty key={x.variantId} id={x.variantId} name={x.name} value={x.qty} set={(qty) => change(x.variantId, { qty })} />
      <button type="button" className="x" aria-label={`Remove ${x.name}`} onClick={() => { setList((l) => l.filter((i) => i !== x)); document.getElementById("qi")?.focus({ preventScroll: true }); }}><Icon n="x" /></button></li>)}</ul><p className="qt"><b>{plural(list.length, "product")}, {units.toLocaleString("en-IN")} unit{units === 1 ? "" : "s"}</b>We will reply with your price.</p></>
      : <div className="qn"><p>{ready ? "Your list is empty. Search above, or start with one of these." : "Loading your list…"}</p>{ready && <div className="tabs">{start.map((x) => <button type="button" key={x.handle} className="chip" onClick={() => add([[x.handle, 10]], true)}>+ {x.name.length > 34 ? x.name.slice(0, 32) + "…" : x.name}</button>)}</div>}</div>}
      {inCart.length > 0 && <button type="button" className="lk" onClick={() => add(inCart.map((l) => [l.variantId, l.qty]))}>Add {plural(inCart.length, "item")} from your cart</button>}</div></div>
    <form className="bx1 form" noValidate ref={f.ref} onSubmit={submit}><h3 className="f2">2. Where should we send the quote?</h3>{f.field("Name", "name", { autoComplete: "name", maxLength: 120 })}{f.field("Company", "co", { autoComplete: "organization", maxLength: 160 })}{f.field("Email", "email", { type: "email", autoComplete: "email" })}{f.field("Mobile number", "tel", { type: "tel", inputMode: "numeric", autoComplete: "tel-national" })}{f.field("Delivery pincode", "pin", { inputMode: "numeric", autoComplete: "postal-code" })}{f.field("GSTIN (optional)", "gst", { autoCapitalize: "characters" })}
      <label className="f2">Anything else? (optional)<textarea name="m" rows={3} maxLength={2000} value={f.v.m} onChange={(e) => f.set("m", e.target.value)} placeholder="Cable lengths, installation date or a product we do not list" /></label>
      <div className="vh" aria-hidden="true"><label>Leave this empty<input ref={trap} name="extra_field" tabIndex={-1} autoComplete="off" /></label></div>
      {err && <p className="cerr f2" role="alert" style={{ margin: 0 }}>{err}</p>}<div className="row f2"><button className="btn p" disabled={busy}>{busy ? "Sending…" : "Request quote"}</button><button type="button" className="btn o" onClick={() => window.open(waLink(shop, message()), "_blank", "noopener")}><Icon n="chat" />Send on WhatsApp</button></div></form></div>;
}
/** Keeps what is being typed, and settles on a whole number when the field is left. */
function Qty({ id, name, value, set }: { id: string; name: string; value: number; set: (n: number) => void }) {
  const [t, setT] = useState(String(value));
  return <label><span className="vh">Quantity of {name}</span><input type="number" min={1} max={99999} inputMode="numeric" data-q={id} value={t} onChange={(e) => { setT(e.target.value); if (+e.target.value >= 1) set(whole(e.target.value)); }} onBlur={() => { const n = whole(t); setT(String(n)); set(n); }} /></label>;
}
function Find({ onAdd }: { onAdd: (handle: string) => void }) {
  const [v, setV] = useState(""), [l, setL] = useState<CardProduct[] | null>(null), q = v.trim();
  useEffect(() => {
    setL(null); if (q.length < 2) return; const c = new AbortController();
    const t = setTimeout(() => fetch(`/api/suggest?q=${encodeURIComponent(q)}`, { signal: c.signal }).then((r) => r.json()).then((x) => setL(x.items.slice(0, 5))).catch(() => {}), 180);
    return () => { clearTimeout(t); c.abort(); };
  }, [q]);
  const pick = (p: CardProduct) => { setV(""); setL(null); onAdd(p.handle); };
  return <div className="qf" onKeyDown={(e) => { if (e.key === "Escape") setL(null); }} onBlur={(e) => { if (!e.currentTarget.contains(e.relatedTarget)) setL(null); }}><label htmlFor="qi">Add products</label><div className="qi"><Icon n="search" /><input id="qi" type="search" autoComplete="off" placeholder="Search by product or port" value={v} onChange={(e) => setV(e.target.value)} onKeyDown={(e) => { if (e.key === "Enter") { e.preventDefault(); if (l?.[0]) pick(l[0]); } }} /></div>
    {l && <div id="qo">{l.length ? l.map((p) => <button type="button" key={p.handle} onMouseDown={(e) => e.preventDefault()} onClick={() => pick(p)}><Photo src={p.image} /><span>{p.name}</span><b>Add</b></button>) : <p className="mut">No match. Describe it in the message box and we will help.</p>}</div>}</div>;
}
