"use client";
import { useState } from "react";
import { call } from "@/lib/cart-api";
import { useShop } from "../shop";

export function SignUp() {
  const { toast } = useShop(), [v, setV] = useState(""), [busy, setBusy] = useState(false), [done, setDone] = useState("");
  const submit = async (e: React.FormEvent) => { e.preventDefault(); if (busy) return; setBusy(true); try { const r = await call("/store/newsletter", { body: { email: v } }); setDone(r.confirm ? "Check your email and confirm to finish." : "Thank you. Your email is saved, and we will ask you to confirm it before we send anything."); } catch (x) { toast((x as Error).message); } setBusy(false); };
  return done ? <p role="status">{done}</p> : <form onSubmit={submit}><input type="email" required placeholder="Your email" aria-label="Your email" autoComplete="email" value={v} onChange={(e) => setV(e.target.value)} /><button className="x-btn" disabled={busy}>{busy ? "Wait…" : "Sign up"}</button></form>;
}
