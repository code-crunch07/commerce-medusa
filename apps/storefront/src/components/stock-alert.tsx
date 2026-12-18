"use client";
import { useEffect, useState } from "react";
import { call } from "@/lib/cart-api";
import { useFeatures } from "@/lib/features";
import { useAccount } from "./account";
import { WaLink } from "./details";

/** For sold-out options. Without email there is no way to keep the promise, so it offers WhatsApp instead. */
export function StockAlert({ variantId, name }: { variantId: string; name: string }) {
  const f = useFeatures(), { customer } = useAccount(), [email, setEmail] = useState(""), [state, setState] = useState<"" | "busy" | "done">(""), [err, setErr] = useState("");
  useEffect(() => { setState(""); setErr(""); }, [variantId]);
  useEffect(() => { if (customer?.email) setEmail((e) => e || customer.email); }, [customer?.email]);
  if (!f) return null;
  if (!f.emails) return <p className="note"><WaLink className="lk" text={`Hi Etzin, please tell me when this is back in stock: ${name}`}>Ask us on WhatsApp when it will be back</WaLink></p>;
  if (state === "done") return <p className="sal" role="status">We will email you once when it is back in stock.</p>;
  return <form className="sal" onSubmit={async (e) => { e.preventDefault(); setState("busy"); setErr(""); try { await call("/store/stock-alerts", { body: { email, variant_id: variantId } }); setState("done"); } catch (x) { setErr((x as Error).message); setState(""); } }}><label htmlFor="sal">Email me when it is back</label><div className="pin"><input id="sal" type="email" required autoComplete="email" placeholder="Email address" value={email} onChange={(e) => setEmail(e.target.value)} /><button className="btn p" disabled={state === "busy"}>Notify me</button></div>{err && <p className="err" role="alert">{err}</p>}</form>;
}
