"use client";
import Link from "next/link";
import { useEffect, useState } from "react";
import { call, CartError } from "@/lib/cart-api";
import { toStatus, type Status } from "@/lib/checkout";
import { useAccount } from "./account";
import { Badge, Courier, day, headline, Progress } from "./order-parts";
import { Icon, Photo } from "./ui";
import { WaLink } from "./details";

type Found = { number: number; date: string; status: Status; place: string; items: { name: string; option: string; image: string | null; qty: number }[] };
const FAQ = [["I cannot find my order number", "It is on the page you saw after ordering. You can also send us your phone number on WhatsApp."], ["My tracking has not updated", "Couriers can take up to a day to show the first scan after dispatch."], ["I was not home for the delivery", "Couriers usually try again the next working day. Message us if you want to change the time."], ["It says delivered, but I do not have it", "Check with neighbours or building security first. Then message us with your order number and we will ask the courier."]];
export function TrackPage() {
  const { customer } = useAccount(), [n, setN] = useState(""), [c, setC] = useState(""), [o, setO] = useState<Found | null>(null), [err, setErr] = useState(""), [busy, setBusy] = useState(false);
  useEffect(() => { const x = new URLSearchParams(location.search).get("order"); if (x) setN(x.replace(/\D/g, "").slice(0, 10)); }, []);
  const go = async (e: React.FormEvent) => {
    e.preventDefault(); setO(null);
    if (!/\d/.test(n)) return setErr("Enter your order number."); if (c.trim().length < 6) return setErr("Enter the email or mobile number you used for the order.");
    setBusy(true); setErr("");
    try {
      const { order: x } = await call("/store/track", { body: { number: n, contact: c } });
      setO({ number: x.display_id, date: x.created_at, status: toStatus(x), place: [x.shipping_address.city, x.shipping_address.province].filter(Boolean).join(", "), items: x.items.map((i: { product_title: string; variant_title: string; thumbnail: string; quantity: number }) => ({ name: i.product_title, option: i.variant_title === "Default" ? "" : i.variant_title ?? "", image: i.thumbnail ?? (/^Gift (card|wrap|note)/.test(i.product_title) ? "gift:" : null), qty: i.quantity })) });
    } catch (x) { const s = x instanceof CartError ? x.status : 0; setErr(s === 404 ? "We cannot find an order with those details. Check the number and use the same email or mobile number as on the order." : s === 429 ? "Too many tries. Please wait 15 minutes, or message us on WhatsApp." : "We could not check that now. Please try again."); }
    setBusy(false);
  };
  return <><div className="tk"><div className="w"><div><h1>Track your order</h1><p>Use your order number and the email or mobile number you ordered with.</p></div><form noValidate onSubmit={go} className="tf2"><label>Order number<input value={n} onChange={(e) => setN(e.target.value)} inputMode="numeric" autoComplete="off" /></label><label>Email or mobile number<input value={c} onChange={(e) => setC(e.target.value)} autoComplete="email" /></label><button className="btn g" disabled={busy}>{busy ? "Checking…" : "Track order"}</button><p role="alert">{err}</p></form></div></div>
    {o && <div className="w tr1"><div><div className="bx1"><div className="oh"><div><p className="mut">Order {o.number}, placed {day(o.date)}</p><h2 className="big1">{headline(o.status)}</h2></div><Badge s={o.status} /></div><Progress s={o.status} /></div></div><aside><div className="bx1"><h2>In this order</h2><ul className="oi">{o.items.map((i, x) => <li key={x}><span className="oim"><Photo src={i.image} /><b>{i.qty}</b></span><span>{i.name}{i.option && <small>{i.option}</small>}</span></li>)}</ul></div><div className="bx1"><h2>Delivery details</h2><table><tbody><tr><td>Delivering to</td><td>{o.place}</td></tr><tr><td>Courier number</td><td><Courier s={o.status} /></td></tr></tbody></table><WaLink className="btn o full" style={{ marginTop: 16 }} text={`I need help with my delivery. Order ${o.number}.`}><Icon n="chat" />Get help with this order</WaLink></div></aside></div>}
    <div className="w tq"><div><h2>Common questions</h2>{FAQ.map(([q, a]) => <details className="faq" key={q}><summary>{q}<Icon n="down" /></summary><p>{a}</p></details>)}</div><div className="lb1"><h2>See all your orders</h2><p>{customer ? "Orders placed while logged in are in your account." : "Log in to see orders placed with your account and check out faster."}</p><Link className="btn p" href={customer ? "/account/orders" : "/account"}>{customer ? "Go to your orders" : "Log in"}</Link></div></div></>;
}
