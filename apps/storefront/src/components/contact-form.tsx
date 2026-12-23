"use client";
import { useEffect, useRef, useState } from "react";
import { call, CartError } from "@/lib/cart-api";
import { kindOf, span, waLink, type Details, type Span } from "@/lib/details";
import { useAccount } from "./account";
import { useDetails } from "./details";
import { useForm } from "./form";
import { Icon } from "./ui";

const TOPICS: Record<string, string> = { "Choosing a product": "", "An existing order": "", "Return or refund": "You can return a product within 7 days of delivery.", Warranty: "Describe the fault and when it started.", "Bulk order": "Include the products, quantities and your GSTIN if you have one.", "Something else": "" };
const WITH_ORDER = ["An existing order", "Return or refund", "Warranty"];

export function ContactForm() {
  const details = useDetails(), { customer } = useAccount(), [busy, setBusy] = useState(false), [err, setErr] = useState(""), [sent, setSent] = useState(""), trap = useRef<HTMLInputElement>(null);
  const f = useForm<Record<string, string>>({ name: "", email: "", topic: "", ord: "", m: "" }, ["ord"]), { fill } = f, order = WITH_ORDER.includes(f.v.topic), hint = f.v.topic === "Choosing a product" ? kindOf(details).topic : TOPICS[f.v.topic];
  useEffect(() => { if (customer) fill({ name: customer.name, email: customer.email }); }, [customer, fill]);
  const submit = async (e: React.FormEvent) => {
    e.preventDefault(); if (busy || !f.valid()) return; setBusy(true); setErr("");
    try { await call("/store/contact", { body: { name: f.v.name, email: f.v.email, topic: f.v.topic, order_number: order ? f.v.ord.trim() : "", message: f.v.m, website: trap.current?.value ?? "" } }); setSent(f.v.email.trim()); f.set("m", ""); }
    catch (x) { setErr(x instanceof CartError && x.status === 429 ? "You have sent several messages. Please wait 15 minutes, or message us on WhatsApp." : "We could not send your message. Please try again, or send it on WhatsApp."); }
    setBusy(false);
  };
  const text = () => [`Hi ${details.name},`, f.v.topic && `Topic: ${f.v.topic}`, order && f.v.ord && `Order: ${f.v.ord}`, f.v.m.trim(), f.v.name.trim() && `From ${f.v.name.trim()}`].filter(Boolean).join("\n");
  if (sent) return <div className="bx1" role="status" style={{ marginTop: 0 }}><h3>Message sent</h3><p style={{ margin: "8px 0 18px" }}>We will reply to {sent}. We usually reply within 24 hours.</p><button className="btn o" onClick={() => setSent("")}>Send another message</button></div>;
  return <form className="form" noValidate ref={f.ref} onSubmit={submit}>{f.field("Name", "name", { autoComplete: "name", maxLength: 120 })}{f.field("Email", "email", { type: "email", autoComplete: "email" })}
    <label className="f2">What is it about?<select name="topic" required value={f.v.topic} aria-invalid={!!f.bad.topic} onChange={(e) => f.set("topic", e.target.value)}><option value="">Choose a topic</option>{Object.keys(TOPICS).map((t) => <option key={t}>{t}</option>)}</select>{hint && <small className="hp">{hint}</small>}{f.bad.topic && <span className="err">Choose a topic.</span>}</label>
    {order && f.field("Order number (optional)", "ord", { autoComplete: "off", maxLength: 40 }, "f2")}
    <label className="f2">Message<textarea name="m" required rows={5} maxLength={4000} value={f.v.m} aria-invalid={!!f.bad.m} onChange={(e) => f.set("m", e.target.value)} />{f.bad.m && <span className="err">{f.bad.m}</span>}</label>
    <div className="vh" aria-hidden="true"><label>Leave this empty<input ref={trap} name="extra_field" tabIndex={-1} autoComplete="off" /></label></div>
    {err && <p className="cerr f2" role="alert" style={{ margin: 0 }}>{err}</p>}<div className="row f2"><button className="btn p" disabled={busy}>{busy ? "Sending…" : "Send message"}</button><button type="button" className="btn o" onClick={() => window.open(waLink(details, text()), "_blank", "noopener")}><Icon n="chat" />Send on WhatsApp</button></div></form>;
}

const now = (d: Details) => {
  const p = Object.fromEntries(new Intl.DateTimeFormat("en-GB", { timeZone: "Asia/Kolkata", weekday: "short", hour: "2-digit", minute: "2-digit", hourCycle: "h23" }).formatToParts(new Date()).map((x) => [x.type, x.value])), at = `${p.hour}:${p.minute}`;
  const day = p.weekday === "Sun" ? 2 : p.weekday === "Sat" ? 1 : 0, s = d.hours[(["weekdays", "saturday", "sunday"] as const)[day]]; return { day, open: !!s && at >= s[0] && at < s[1] };
};
export function Hours() {
  const d = useDetails(), [t, setT] = useState<ReturnType<typeof now> | null>(null);
  useEffect(() => { const f = () => setT(now(d)); f(); const i = setInterval(f, 60_000); return () => clearInterval(i); }, [d]);
  return <div className="bx1"><div className="hd"><h2>Opening hours</h2>{t && <span className={`os ${t.open ? "dl1" : ""}`}>{t.open ? "Open now" : "Closed now"}</span>}</div><table><tbody>{([["Monday to Friday", d.hours.weekdays], ["Saturday", d.hours.saturday], ["Sunday", d.hours.sunday]] as [string, Span][]).map(([n, h], i) => <tr key={n} className={t?.day === i ? "td1" : ""}><td>{n}{t?.day === i ? " (today)" : ""}</td><td>{span(h)}</td></tr>)}</tbody></table><p className="note">Indian time.{d.hours.weekdays && !d.hours.sunday ? " We answer weekend messages first on Monday." : ""}</p></div>;
}
