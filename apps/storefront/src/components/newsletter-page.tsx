"use client";
import { ShopName } from "./details";
import Link from "next/link";
import { useEffect, useState } from "react";
import { call } from "@/lib/cart-api";

/** Opens from a link in an email. A button does the work, because mail apps open links by themselves to check them. */
export function NewsletterPage() {
  const [q, setQ] = useState<Record<string, string> | null>(null), [s, setS] = useState<"" | "busy" | "done" | "bad">("");
  useEffect(() => setQ(Object.fromEntries(new URLSearchParams(location.search))), []);
  if (!q) return <div className="w empty" style={{ minHeight: "50vh" }} />;
  const stop = q.stop, cart = stop === "cart", run = async () => { setS("busy"); try { await call(`/store/newsletter/${stop ? "stop" : "confirm"}`, { body: { id: q.id, key: q.key, what: stop ?? "news" } }); setS("done"); } catch { setS("bad"); } };
  if (s === "bad" || !q.id) return <div className="w empty"><h1>This link does not work</h1><p style={{ marginTop: 10 }}>Open it again from the email, or contact us and we will help.</p><div className="row"><Link className="btn p" href="/contact">Contact us</Link></div></div>;
  if (s === "done") return <div className="w empty"><h1>{stop ? "You will not get these emails again" : "You are signed up"}</h1><p style={{ marginTop: 10 }} role="status">{stop ? "Emails about orders you place are still sent." : "We will email you about new products and deals. You can stop at any time."}</p><div className="row"><Link className="btn p" href="/products">Shop all products</Link></div></div>;
  return <div className="w empty"><h1>{stop === "price" ? "Stop price drop emails?" : stop === "review" ? "Stop review requests?" : cart ? "Stop cart reminders?" : stop ? "Unsubscribe?" : "Confirm your email"}</h1><p style={{ marginTop: 10 }}>{stop === "price" ? "We will not email you when products on your wishlist get cheaper." : stop === "review" ? "We will not ask you to review your orders again." : cart ? "We will not remind you about unfinished orders again." : stop ? "You will not get our newsletter any more." : <>Get new products and deals from <ShopName /> by email.</>}</p><div className="row"><button className="btn p" disabled={s === "busy"} onClick={run}>{s === "busy" ? "One moment…" : stop ? "Yes, stop" : "Yes, sign me up"}</button></div></div>;
}
