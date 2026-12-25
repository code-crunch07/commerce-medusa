"use client";
import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import content from "@/lib/content.json";
import { fromPrice, plural, qs, rs } from "@/lib/format";
import type { CardProduct } from "@/lib/types";
import { Helper } from "./helper";
import { useDetails, WaLink, useKind } from "./details";
import { Icon, Mark, Photo } from "./ui";

const SizeHelp = () => { const { sizeGuide, faq } = useKind(); return <>{faq.fit[1]}{sizeGuide && <> <Link href={`/guides/${sizeGuide}`}>Open the size guide</Link></>}</>; };
const Wa = ({ children }: { children: React.ReactNode }) => <WaLink>{children}</WaLink>;
const Offer = () => { const { offer } = useDetails(); return offer ? <>Use code <b>{offer.code}</b> in your cart for {offer.text}.</> : <>There is no offer code right now. <Link href="/deals">See products on sale</Link></>; };
const Picks = ({ l }: { l: CardProduct[] }) => <div className="cpl">{l.slice(0, 3).map((p) => <Link key={p.id} href={`/products/${p.handle}`}><Photo src={p.image} /><span>{p.name}<b>{fromPrice(p)}</b></span></Link>)}</div>;
/** "Orders above ₹499 ship free and", from the delivery settings. */
const Ships = () => { const over = useDetails().delivery.free_over; return <>{over == null ? "Orders" : over ? `Orders above ${rs(over)} ship free and` : "Orders ship free and"}</>; };
type Act = "track" | "ideas" | "wa" | "mail" | "bulk";
const ACTS: [Act, string, string][] = [["track", "truck", "Track order"], ["ideas", "search", "Product ideas"], ["wa", "chat", "WhatsApp"], ["mail", "mail", "Email"], ["bulk", "bill", "Bulk enquiry"]];
const FAQ: [RegExp, React.ReactNode | null, Act?][] = [
  [/\bcod\b|cash on/i, <>Online payment through Razorpay is the option at checkout. <Wa>Ask us on WhatsApp</Wa> about cash on delivery.</>],
  [/\bpay|upi|razorpay/i, <>You can pay online through Razorpay. <Link href="/help/payments">Payment details</Link></>],
  [/track|where.*order|my order|etz-?\s?\d+/i, null, "track"],
  [/return|refund|replace|exchange/i, <>You can return a product within 7 days of delivery for a refund or replacement. <Link href="/help/returns">How returns work</Link></>],
  [/ship|deliver|courier|arrive/i, <><Ships /> usually arrive in 1 to 5 business days. <Link href="/help/shipping">Shipping details</Link></>],
  [/gst|invoice/i, <>We provide GST invoices. <Link href="/help/payments">How to get one</Link></>],
  [/coupon|discount|code\b/i, <Offer />],
  [/warrant/i, "Warranty is shown on each product page. If a product develops a fault, message us on WhatsApp with your order number."],
  [/ring size|my size|which size|size chart|measure/i, <SizeHelp />],
  [/cancel/i, <>You can ask to cancel before your order ships. <Link href="/help/cancellation">Cancellation policy</Link></>],
  [/bulk|wholesale|quote/i, null, "bulk"], [/human|person|agent|talk|call\b/i, null, "wa"],
  [/^(hi|hello|hey|namaste)\b/i, "Hello! Choose an option below or tell me what you are looking for."],
];
/** The shopping helper when it is on. If it cannot answer, the simple chat takes over. */
export function Chat() { const { helper } = useDetails(), [off, setOff] = useState(""); return helper && !off ? <Helper hello={helper} gone={setOff} /> : <SimpleChat start={off} />; }
function SimpleChat({ start }: { /** The question that the helper could not answer */ start: string }) {
  const { whatsapp, email, name } = useDetails(), kind = useKind();
  const [open, setOpen] = useState(false), [log, setLog] = useState<{ me?: boolean; n: React.ReactNode }[]>([]);
  const box = useRef<HTMLDivElement>(null), btn = useRef<HTMLButtonElement>(null), input = useRef<HTMLInputElement>(null), close = useRef<HTMLButtonElement>(null);
  const say = (n: React.ReactNode, me = false) => setLog((l) => [...l, { n, me }]);
  useEffect(() => { const f = () => document.body.classList.toggle("scr", scrollY > 240); f(); addEventListener("scroll", f, { passive: true }); return () => removeEventListener("scroll", f); }, []);
  useEffect(() => { const b = box.current, l = b?.lastElementChild as HTMLElement | null; if (b && l) b.scrollTop = log.at(-1)?.me ? b.scrollHeight : Math.max(0, l.offsetTop - 12); }, [log]);
  const began = useRef(false);
  useEffect(() => { if (start) { setOpen(true); document.body.classList.add("chon"); if (began.current) return; began.current = true; say("The shopping helper is not available right now. I can still answer common questions and find products."); ask(start); } }, [start]); // eslint-disable-line react-hooks/exhaustive-deps
  const toggle = (o: boolean) => {
    setOpen(o); document.body.classList.toggle("chon", o);
    if (o && !log.length) say(`Hi! Welcome to ${name}. Choose an option below or tell us what you need.`);
    setTimeout(() => (o ? (innerWidth > 720 ? input.current : close.current) : btn.current)?.focus());
  };
  const setup = async (t: string) => { say(t, true); const r = await fetch(`/api/suggest${qs({ setup: t })}`).then((x) => x.json()).catch(() => null); say(<>Popular for {t}:{r && <Picks l={r.items} />}<Link href={`/products${qs({ setup: t })}`}>See all</Link></>); };
  const act = (a: Act) => say({
    track: <>Have your order number ready, with the email or mobile number you used. <Link href="/track">Track your order</Link></>,
    ideas: <>{kind.setupAsk}<div className="tabs">{kind.setups.slice(0, 6).map(([x]) => <button key={x} className="chip" onClick={() => setup(x)}>{x}</button>)}</div></>,
    wa: <>Message us on WhatsApp at {whatsapp}. We usually reply within 24 hours. <Wa>Open WhatsApp</Wa></>,
    mail: <>Email us at <a href={`mailto:${email}`}>{email}</a>. Include your order number if you have one.</>,
    bulk: <>Tell us what you need and how many. We will reply with a price and delivery date. <Link href="/business">Request a quote</Link></>,
  }[a]);
  const ask = async (v: string) => {
    say(v, true);
    const f = FAQ.find((x) => x[0].test(v)); if (f) return f[1] ? say(f[1]) : act(f[2]!);
    const k = v.toLowerCase().replace(/\b(i|need|want|a|an|the|for|my|me|to|do|you|have|looking|show|is|there|any|please|with|of|can|get|buy|which|what|best)\b/g, " ").replace(/[?!.,]/g, " ").replace(/\s+/g, " ").trim();
    const r = k ? await fetch(`/api/suggest${qs({ q: k, stock: "1" })}`).then((x) => x.json()).catch(() => null) : null;
    say(r?.count ? <>I found {plural(r.count, "product")}:<Picks l={r.items} /><Link href={`/search${qs({ q: k })}`}>See all results</Link></> : <>I am not sure about that one. <Wa>Ask us on WhatsApp</Wa> and a person will help.</>);
  };
  return (
    <div id="chat">
      <button id="cbt" ref={btn} aria-label={open ? "Close support chat" : "Open support chat"} aria-expanded={open} aria-controls="cpn" onClick={() => toggle(!open)}><i className="co1"><Mark html={content.marks.bot} /></i><i className="cx1"><Icon n="x" /></i><span>Chat with us</span></button>
      <div id="cpn" role="dialog" aria-label={`${name} support chat`} hidden={!open} onKeyDown={(e) => e.key === "Escape" && toggle(false)} onClick={(e) => { if (innerWidth <= 720 && (e.target as HTMLElement).closest('a[href^="/"]')) toggle(false); }}>
        <header><span style={{ width: 40, flex: "none" }} dangerouslySetInnerHTML={{ __html: content.marks.bot.replace("<svg", '<svg width="40" height="40" style="width:40px;height:40px;stroke:none"') }} /><div><b>{name} Support</b><span>Automated answers. WhatsApp us for a person.</span></div><button className="x" ref={close} aria-label="Close chat" onClick={() => toggle(false)}><Icon n="x" /></button></header>
        <div id="clg" ref={box} role="log" aria-live="polite" tabIndex={0} aria-label="Messages">{log.map((m, i) => <div key={i} className={m.me ? "me" : "bo"}>{m.n}</div>)}</div>
        <div className="cqs">{ACTS.map(([k, i, t]) => <button key={k} onClick={() => { say(t, true); act(k); }}><Icon n={i} />{t}</button>)}</div>
        <form id="cfm" onSubmit={(e) => { e.preventDefault(); const v = input.current!.value.trim(); input.current!.value = ""; if (v) ask(v); }}><input ref={input} aria-label="Your message" placeholder="Ask about an order or product" autoComplete="off" maxLength={200} /><button className="btn p" aria-label="Send"><Icon n="right" /></button></form>
      </div>
    </div>
  );
}
