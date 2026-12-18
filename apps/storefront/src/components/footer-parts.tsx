"use client";
import { useEffect, useState } from "react";
import { call } from "@/lib/cart-api";
import { useShop } from "./shop";
import type { MenuLink } from "@/lib/menus";
import { Go, Icon } from "./ui";

export function FooterColumn({ title, links }: { title: string; links: MenuLink[] }) {
  const [open, setOpen] = useState(true), [small, setSmall] = useState(false);
  useEffect(() => { const m = matchMedia("(max-width:720px)"), f = () => { setSmall(m.matches); setOpen(!m.matches); }; f(); m.addEventListener("change", f); return () => m.removeEventListener("change", f); }, []);
  return <details className="fc" open={open}><summary onClick={(e) => { e.preventDefault(); if (small) setOpen(!open); }}><h2>{title}</h2><Icon n="down" /></summary>
    <ul>{links.map((l, i) => <li key={i}><Go to={l.url}>{l.label}</Go></li>)}</ul></details>;
}
export function Newsletter() {
  const { toast } = useShop(), [v, setV] = useState(""), [busy, setBusy] = useState(false), [done, setDone] = useState("");
  const submit = async (e: React.FormEvent) => { e.preventDefault(); if (busy) return; setBusy(true); try { const r = await call("/store/newsletter", { body: { email: v } }); setDone(r.confirm ? "Check your email and confirm to finish." : "Thank you. Your email is saved, and we will ask you to confirm it before we send anything."); } catch (x) { toast((x as Error).message); } setBusy(false); };
  if (done) return <p className="newd" role="status">{done}</p>;
  return <form className="news" onSubmit={submit}><input type="email" required aria-label="Email address" placeholder="Email address" autoComplete="email" value={v} onChange={(e) => setV(e.target.value)} /><button disabled={busy}>{busy ? "Wait…" : "Sign up"}</button></form>;
}
