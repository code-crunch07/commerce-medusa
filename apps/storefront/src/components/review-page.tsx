"use client";
import Link from "next/link";
import { useEffect, useState } from "react";
import { call } from "@/lib/cart-api";
import { Write } from "./reviews";
import { Icon, Photo } from "./ui";

type Data = { number: number; first: string; products: { id: string; title: string; thumbnail: string | null; done: boolean }[] };
/** Opens from the email after delivery. The part after # proves who the customer is and is never sent to a server log. */
export function ReviewPage() {
  const [who, setWho] = useState<{ order: string; key: string }>(), [d, setD] = useState<Data | null>(null), [bad, setBad] = useState(""), [sent, setSent] = useState<string[]>([]), [open, setOpen] = useState("");
  useEffect(() => {
    const load = () => { const q = new URLSearchParams(location.hash.slice(1)), w = { order: q.get("order") ?? "", key: q.get("key") ?? "" }; setWho(w); setBad("");
      call("/store/order-reviews", { body: w }).then((x: Data) => { setD(x); setOpen(x.products.find((p) => !p.done)?.id ?? ""); }, (e) => setBad((e as { status?: number }).status === 429 ? "Too many tries. Please wait 15 minutes and open the link again." : "Open it again from the email, or contact us and we will help.")); };
    load(); addEventListener("hashchange", load); return () => removeEventListener("hashchange", load);
  }, []);
  if (bad) return <div className="w empty"><h1>This link does not work</h1><p style={{ marginTop: 10 }}>{bad}</p><div className="row"><Link className="btn p" href="/contact">Contact us</Link></div></div>;
  if (!d) return <div className="w page" style={{ minHeight: "60vh" }}><p className="mut" role="status">Loading your order…</p></div>;
  const left = d.products.filter((p) => !p.done && !sent.includes(p.id)), finish = (id: string) => { setSent((s) => [...s, id]); setOpen(left.find((p) => p.id !== id)?.id ?? ""); };
  return <div className="w rvq"><h1>{left.length ? `Review your order${d.first ? `, ${d.first}` : ""}` : `Thank you${d.first ? `, ${d.first}` : ""}`}</h1><p className="mut">{left.length ? `Order ${d.number}. Tell other customers what worked for you.` : "You have reviewed everything in this order."}</p>
    <ul>{d.products.map((p) => { const ok = p.done || sent.includes(p.id); return <li key={p.id} className="bx1"><div className="rvh"><span><Photo src={p.thumbnail} /></span><h2>{p.title}</h2>{ok ? <p className="gn" role="status"><Icon n="ok" />{sent.includes(p.id) ? "Sent. We check it before it appears." : "Reviewed"}</p> : open !== p.id && <button className="btn o" onClick={() => setOpen(p.id)}>Write a review</button>}</div>
      {!ok && open === p.id && <Write pid={p.id} send={(b) => call("/store/order-reviews/add", { body: { ...who, ...b } })} done={() => finish(p.id)} />}</li>; })}</ul>
    {!left.length && <Link className="btn p" href="/products">Keep shopping</Link>}</div>;
}
