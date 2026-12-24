"use client";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useCallback, useEffect, useRef, useState } from "react";
import { call, CartError } from "@/lib/cart-api";
import { useAccount } from "./account";
import { useDetails, WaLink } from "./details";
import { useForm } from "./form";
import { Icon } from "./ui";

type Kind = "store" | "video";
type Open = { kinds: Kind[]; minutes: number; days: { day: string; times: string[] }[] };
const IN = { timeZone: "Asia/Kolkata" } as const;
const clock = (t: string) => new Date(t).toLocaleTimeString("en-IN", { ...IN, hour: "numeric", minute: "2-digit" }), whole = (t: string) => new Date(t).toLocaleDateString("en-IN", { ...IN, weekday: "long", day: "numeric", month: "long" });
const short = (d: string) => { const x = new Date(`${d}T12:00:00+05:30`); return [x.toLocaleDateString("en-IN", { ...IN, weekday: "short" }), x.toLocaleDateString("en-IN", { ...IN, day: "numeric", month: "short" })]; };
const hour = (t: string) => Number(new Date(t).toLocaleString("en-GB", { ...IN, hour: "2-digit", hourCycle: "h23" }));
const PARTS: [string, (h: number) => boolean][] = [["Morning", (h) => h < 12], ["Afternoon", (h) => h >= 12 && h < 17], ["Evening", (h) => h >= 17]];

export function VisitPage({ product }: { product: { handle: string; name: string; image: string | null } | null }) {
  const d = useDetails(), { customer } = useAccount(), router = useRouter(), [o, setO] = useState<Open | null>(null), [bad, setBad] = useState(false), [kind, setKind] = useState<Kind>("store"), [day, setDay] = useState(""), [at, setAt] = useState(""), [note, setNote] = useState(""), [busy, setBusy] = useState(false), [err, setErr] = useState(""), trap = useRef<HTMLInputElement>(null);
  const f = useForm<Record<"name" | "tel" | "email", string>>({ name: "", tel: "", email: "" }, ["email"]), { fill } = f;
  const load = useCallback(() => call("/store/visits").then((x: Open) => { setO(x); setKind((k) => (x.kinds.includes(k) ? k : x.kinds[0])); setDay((v) => (x.days.some((y) => y.day === v) ? v : x.days[0]?.day ?? "")); }, () => setBad(true)), []);
  useEffect(() => { void load(); }, [load]);
  useEffect(() => { if (customer) fill({ name: customer.name, tel: customer.tel, email: customer.email }); }, [customer, fill]);
  const times = o?.days.find((x) => x.day === day)?.times ?? [];
  const submit = async (e: React.FormEvent) => {
    e.preventDefault(); if (busy) return; setErr(""); if (!at) return setErr("Choose a time first."); if (!f.valid()) return; setBusy(true);
    try { const { id } = await call("/store/visits", { body: { kind, at, name: f.v.name, phone: f.v.tel, email: f.v.email, product: product?.handle, note, website: trap.current?.value ?? "" } }); router.push(id ? `/visit/${id}` : "/"); }
    catch (x) { setErr(x instanceof CartError && x.status < 500 ? x.message : "We could not book that now. Please try again, or message us on WhatsApp."); setAt(""); void load(); setBusy(false); }
  };
  return <><div className="w ch"><h1>{o?.kinds.length === 1 ? (o.kinds[0] === "store" ? "Book a Visit" : "Book a Video Call") : "Book a Visit or Video Call"}</h1><p className="mut">{o?.minutes ? `${o.minutes} minutes with one of us. It is free, and you do not have to buy anything.` : "Meet us in the shop or on a video call."}</p></div>
    <div className="w vs1">{bad || (o && !o.days.length) ? <div className="bx1"><h2>{bad ? "We Could Not Load the Times" : "No Free Times Right Now"}</h2><p style={{ margin: "8px 0 16px" }}>Message us and we will find a time together.</p><WaLink className="btn p"><Icon n="chat" />WhatsApp us</WaLink></div> : !o ? <p className="mut" role="status">Loading free times…</p> : <form noValidate ref={f.ref} onSubmit={submit}>
      {o.kinds.length > 1 && <fieldset className="vsk"><legend>How would you like to meet?</legend>{([["store", "In the shop", d.address[0]], ["video", "Video call", "On WhatsApp, at your mobile number"]] as const).map(([k, t, s]) => <button type="button" key={k} aria-pressed={kind === k} onClick={() => setKind(k)}><b>{t}</b><span>{s}</span></button>)}</fieldset>}
      <fieldset><legend>Day</legend><div className="vsd">{o.days.map((x) => { const [w, n] = short(x.day); return <button type="button" key={x.day} aria-pressed={x.day === day} onClick={() => { setDay(x.day); setAt(""); }}><span>{w}</span><b>{n}</b></button>; })}</div></fieldset>
      <fieldset><legend>Time</legend>{PARTS.map(([t, is]) => { const l = times.filter((x) => is(hour(x))); return l.length > 0 && <div key={t} className="vst"><span>{t}</span><div>{l.map((x) => <button type="button" key={x} className="chip" aria-pressed={x === at} onClick={() => { setAt(x); setErr(""); }}>{clock(x)}</button>)}</div></div>; })}<p className="note">Indian time.</p></fieldset>
      <fieldset><legend>Your details</legend><div className="form">{f.field("Name", "name", { autoComplete: "name", maxLength: 80 })}{f.field("Mobile number", "tel", { type: "tel", inputMode: "numeric", autoComplete: "tel-national" }, "", kind === "video" ? "We call you on WhatsApp here" : "In case something changes")}{f.field("Email (optional)", "email", { type: "email", autoComplete: "email" }, "f2", "For a confirmation and a reminder")}<label className="f2">What would you like to see? (optional)<textarea rows={3} maxLength={500} value={note} onChange={(e) => setNote(e.target.value)} /></label></div></fieldset>
      <div className="vh" aria-hidden="true"><label>Leave this empty<input ref={trap} name="extra_field" tabIndex={-1} autoComplete="off" /></label></div>
      {err && <p className="cerr" role="alert">{err}</p>}<button className="btn p full bigp" disabled={busy}>{busy ? "Booking…" : at ? `Book ${short(day)[1]}, ${clock(at)}` : "Choose a time"}</button></form>}
      <aside>{product && <Link className="vsp" href={`/products/${product.handle}`}>{product.image && /* eslint-disable-next-line @next/next/no-img-element */ <img src={product.image} alt="" />}<span>We will have this ready<b>{product.name}</b></span></Link>}{kind === "store" && o?.kinds.includes("store") !== false && <Where address={[d.address[0], d.landmark, ...d.address.slice(1)]} map={d.map} />}</aside></div></>;
}
const Where = ({ address, map }: { address: string[]; map: string | null }) => <div className="bx1"><h2>Where to Find Us</h2><p style={{ marginTop: 8 }}>{address.filter(Boolean).map((x, i) => <span key={i} style={{ display: "block" }}>{x}</span>)}</p>{map && <a className="btn o full" style={{ marginTop: 14 }} href={map} target="_blank" rel="noopener">Open in Maps</a>}</div>;

type Visit = { id: string; kind: Kind; starts_at: string; minutes: number; name: string; product: string | null; handle: string | null; note: string | null; status: string; email: boolean; address: string[]; map: string | null };
/** A file that phones and computers open in their own calendar. */
function calendar(v: Visit, shop: string) {
  const t = (d: number) => new Date(d).toISOString().replace(/[-:]|\.\d{3}/g, ""), x = (s: string) => s.replace(/[\\;,]/g, (c) => `\\${c}`).replace(/\r?\n/g, "\\n"), a = +new Date(v.starts_at);
  const text = ["BEGIN:VCALENDAR", "VERSION:2.0", "PRODID:-//shop//visit//EN", "BEGIN:VEVENT", `UID:${v.id}@${location.hostname}`, `DTSTAMP:${t(Date.now())}`, `DTSTART:${t(a)}`, `DTEND:${t(a + v.minutes * 60_000)}`, `SUMMARY:${x(v.kind === "store" ? `Visit to ${shop}` : `Video call with ${shop}`)}`, ...(v.kind === "store" ? [`LOCATION:${x(v.address.join(", "))}`] : []), "END:VEVENT", "END:VCALENDAR"].join("\r\n");
  const l = document.createElement("a"); l.href = URL.createObjectURL(new Blob([text], { type: "text/calendar" })); l.download = "visit.ics"; l.click(); setTimeout(() => URL.revokeObjectURL(l.href), 2000);
}
export function VisitDone({ id }: { id: string }) {
  const { name } = useDetails(), [v, setV] = useState<Visit | null>(null), [bad, setBad] = useState(false), [sure, setSure] = useState(false), [busy, setBusy] = useState(false), [err, setErr] = useState(""), path = `/store/visits/${encodeURIComponent(id)}`;
  useEffect(() => { call(path).then((x) => setV(x.visit), () => setBad(true)); }, [path]);
  if (bad) return <div className="w empty"><h1>We Can’t Show This Booking</h1><p style={{ marginTop: 10 }}>Check the link, or message us and we will look it up.</p><div className="row"><Link className="btn p" href="/contact">Contact us</Link></div></div>;
  if (!v) return <div className="w ch" style={{ minHeight: "60vh" }}><p className="mut" role="status">Loading your booking…</p></div>;
  const off = v.status === "cancelled", coming = v.status === "booked" && +new Date(v.starts_at) > Date.now(), what = v.kind === "store" ? "visit" : "video call";
  const cancel = async () => { setBusy(true); setErr(""); try { setV((await call(path, { method: "DELETE" })).visit); setSure(false); } catch (e) { setErr((e as Error).message); } setBusy(false); };
  return <div className="w vs1" style={{ paddingTop: 40 }}><div><h1>{off ? "Your Booking Is Cancelled" : coming ? "You Are Booked" : `Your ${v.kind === "store" ? "Visit" : "Video Call"}`}</h1>
    <p className="vsw" data-off={off || undefined}><b>{whole(v.starts_at)}</b>{clock(v.starts_at)}, {v.minutes} minutes</p>
    {!off && coming && <p>{v.kind === "store" ? "We look forward to seeing you in the shop." : "We call you on WhatsApp at the number you gave us."}{v.email ? " A confirmation is on its way by email." : " Save this page, so you can find your booking again."}</p>}
    {v.product && <p style={{ marginTop: 10 }}>We will have this ready: {v.handle ? <Link className="lk" href={`/products/${v.handle}`}>{v.product}</Link> : v.product}</p>}
    {coming && (sure ? <div className="chq" role="group" aria-label="Cancel this booking" style={{ marginTop: 24 }}><p><b>Cancel your {what}?</b> The time becomes free for someone else.</p><div className="row"><button className="btn p" disabled={busy} onClick={cancel}>{busy ? "Cancelling…" : "Yes, cancel"}</button><button className="btn o" disabled={busy} onClick={() => setSure(false)}>Keep it</button></div></div>
      : <div className="row" style={{ marginTop: 24 }}><button className="btn p" onClick={() => calendar(v, name)}><Icon n="cal" />Add to calendar</button><button className="btn o" onClick={() => setSure(true)}>Cancel booking</button></div>)}
    {!coming && <div className="row" style={{ marginTop: 24 }}><Link className="btn p" href="/visit">Book another time</Link></div>}{err && <p className="err" role="alert">{err}</p>}</div>
    <aside>{v.kind === "store" && !off && <Where address={v.address} map={v.map} />}</aside></div>;
}
