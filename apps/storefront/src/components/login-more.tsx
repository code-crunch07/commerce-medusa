"use client";
import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { useFeatures } from "@/lib/features";
import { send, useAccount } from "./account";
import { useForm } from "./form";

const WHY: Record<string, string> = { exists: "There is already an account with this email. Log in with your password instead.", failed: "We could not log you in with Google. Please try again.", cancelled: "Google login was cancelled." };
/** Google and mobile code login, shown only when they are connected in the admin. */
export function LoginMore() {
  const f = useFeatures(), [code, setCode] = useState(false), [why, setWhy] = useState(""), [next, setNext] = useState("");
  useEffect(() => { const q = new URLSearchParams(location.search); setWhy(WHY[q.get("login") ?? ""] ?? ""); setNext(q.get("next") === "/checkout" ? "?next=/checkout" : ""); }, []);
  return <>{why && <p className="cerr" role="alert" style={{ margin: "16px 0 0" }}>{why}</p>}{f && (f.google || f.otp) && <div className="lmo"><p><span>or</span></p>
    {/* A full page load on purpose: this address sends the browser on to Google. */}
    {f.google && <a className="btn gog" href={`/api/google${next}`}><svg viewBox="0 0 48 48" aria-hidden="true"><path fill="#4285F4" d="M45.1 24.5c0-1.6-.1-3.1-.4-4.5H24v8.5h11.800a10.100 10.100 0 0 1-4.400 6.600v5.500h7.100c4.200-3.800 6.600-9.500 6.600-16.100z" /><path fill="#34A853" d="M24 46c5.900 0 10.900-2 14.500-5.400l-7.100-5.500c-2 1.300-4.500 2.100-7.400 2.100-5.700 0-10.500-3.900-12.300-9.100H4.400v5.700A22 22 0 0 0 24 46z" /><path fill="#FBBC05" d="M11.700 28.100a13.200 13.200 0 0 1 0-8.200v-5.700H4.400a22 22 0 0 0 0 19.600z" /><path fill="#EA4335" d="M24 10.800c3.200 0 6.100 1.100 8.400 3.300l6.300-6.300A22 22 0 0 0 4.400 14.200l7.300 5.700C13.500 14.700 18.300 10.800 24 10.800z" /></svg>Continue with Google</a>}
    {f.otp && (code ? <Otp /> : <button className="btn o" onClick={() => setCode(true)}>Log in with a mobile code</button>)}</div>}</>;
}
function Otp() {
  const { enter } = useAccount(), router = useRouter(), [step, setStep] = useState<"tel" | "code" | "new">("tel"), [busy, setBusy] = useState(false), [err, setErr] = useState(""), [note, setNote] = useState("");
  const a = useForm<Record<string, string>>({ tel: "" }), [code, setCode] = useState(""), b = useForm<Record<string, string>>({ name: "", email: "" });
  const run = async (fn: () => Promise<unknown>) => { if (busy) return; setBusy(true); setErr(""); setNote(""); try { await fn(); } catch (x) { setErr((x as Error).message); } setBusy(false); };
  const ask = (again = false) => run(async () => { await send("/api/account/otp", { body: { phone: a.v.tel } }); setStep("code"); setCode(""); if (again) setNote("We have sent a new code."); });
  const inn = () => { if (new URLSearchParams(location.search).get("next") === "/checkout") router.push("/checkout"); };
  const bad = err && <p className="cerr" role="alert" style={{ margin: 0 }}>{err}</p>;
  if (step === "tel") return <form className="form one" noValidate ref={a.ref} onSubmit={(e) => { e.preventDefault(); if (a.valid()) ask(); }}>{a.field("Mobile number", "tel", { type: "tel", inputMode: "numeric", autoComplete: "tel-national", autoFocus: true }, "", "We will send a 6-digit code by SMS")}{bad}<button className="btn p" disabled={busy}>{busy ? "Sending…" : "Send code"}</button></form>;
  if (step === "code") return <form className="form one" noValidate onSubmit={(e) => { e.preventDefault(); if (!/^\d{6}$/.test(code)) return setErr("Enter the 6-digit code."); run(async () => { const r = await send("/api/account/otp", { body: { phone: a.v.tel, code } }); if (r.more) return setStep("new"); await enter("session", {}); inn(); }); }}><label>Code sent to +91 {a.v.tel}<input inputMode="numeric" autoComplete="one-time-code" maxLength={6} autoFocus value={code} onChange={(e) => setCode(e.target.value.replace(/\D/g, ""))} /></label>{bad}{note && <p className="mut" role="status">{note}</p>}<button className="btn p" disabled={busy}>{busy ? "Checking…" : "Log in"}</button><div className="pwr"><button type="button" className="lk" onClick={() => { setErr(""); setStep("tel"); }}>Change number</button><button type="button" className="lk" disabled={busy} onClick={() => ask(true)}>Send a new code</button></div></form>;
  return <form className="form one" noValidate ref={b.ref} onSubmit={(e) => { e.preventDefault(); if (b.valid()) run(async () => { await send("/api/account/otp-new", { body: b.v }); await enter("session", {}); inn(); }); }}><p>Your number is confirmed. Add your name and email to finish.</p>{b.field("Full name", "name", { autoComplete: "name", autoFocus: true })}{b.field("Email", "email", { type: "email", autoComplete: "email" }, "", "For invoices and order updates")}{bad}<button className="btn p" disabled={busy}>{busy ? "Saving…" : "Create account"}</button></form>;
}
