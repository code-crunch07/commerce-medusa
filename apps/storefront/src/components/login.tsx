"use client";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { CartError } from "@/lib/cart-api";
import { useEmails } from "@/lib/features";
import { send, useAccount } from "./account";
import { useForm } from "./form";
import { LoginMore } from "./login-more";
import { Icon } from "./ui";
import { WaLink, ShopName } from "./details";

export function Login() {
  const [mode, setMode] = useState<"login" | "signup" | "forgot">("login");
  useEffect(() => { if (new URLSearchParams(location.search).has("forgot")) setMode("forgot"); }, []);
  return <div className="w lg"><div className="lf">{mode === "forgot" ? <Forgot back={() => setMode("login")} /> : <><Enter key={mode} mode={mode} go={setMode} /><LoginMore /></>}
    <div className="ng"><b>Ordered as a guest?</b><Link className="lk" href="/track">Track your order without logging in</Link></div></div>
    <div className="lb1"><h2>Everything for your orders in one place</h2><ul>{[["truck", "Track every order", "See when it is packed, shipped and delivered."], ["home", "Check out faster", "Save your addresses and use them again."], ["bill", "Keep your GST details", "Save your GSTIN once and use it on every order."], ["heart", "Keep your wishlist", "Open it on any device."]].map(([i, a, b]) => <li key={a}><Icon n={i} /><span><b>{a}</b>{b}</span></li>)}</ul></div></div>;
}
function Enter({ mode, go }: { mode: "login" | "signup"; go: (m: "login" | "signup" | "forgot") => void }) {
  const up = mode === "signup", { enter } = useAccount(), router = useRouter(), [busy, setBusy] = useState(false), [err, setErr] = useState(""), [show, setShow] = useState(false);
  const f = useForm<Record<string, string>>(up ? { name: "", email: "", password: "" } : { email: "", password: "" }, [], up ? [] : ["password"]);
  const submit = async (e: React.FormEvent) => {
    e.preventDefault(); if (busy || !f.valid()) return; setBusy(true); setErr("");
    try { await enter(mode, f.v); if (new URLSearchParams(location.search).get("next") === "/checkout") router.push("/checkout"); } catch (x) { setErr((x as Error).message); setBusy(false); }
  };
  return <><h1>{up ? "Create an account" : "Log in"}</h1><p className="mut">{up ? "Already have one?" : <>New to <ShopName />?</>} <button className="lk" onClick={() => go(up ? "login" : "signup")}>{up ? "Log in" : "Create an account"}</button></p>
    <form className="form one" noValidate ref={f.ref} onSubmit={submit}>{up && f.field("Full name", "name", { autoComplete: "name" })}{f.field("Email", "email", { type: "email", autoComplete: "email" })}{f.field("Password", "password", { type: show ? "text" : "password", autoComplete: up ? "new-password" : "current-password" }, "", up ? "At least 8 characters" : "")}
      <div className="pwr"><label className="ck"><input type="checkbox" checked={show} onChange={(e) => setShow(e.target.checked)} />Show password</label>{!up && <button type="button" className="lk" onClick={() => go("forgot")}>Forgot password?</button>}</div>
      {err && <p className="cerr" role="alert" style={{ margin: 0 }}>{err}</p>}<button className="btn p" disabled={busy}>{busy ? "Please wait…" : up ? "Create account" : "Log in"}</button></form>
    {up && <p className="note">By creating an account you accept our <Link className="lk" href="/help/terms-and-conditions">terms</Link> and <Link className="lk" href="/help/privacy-policy">privacy policy</Link>.</p>}</>;
}
function Forgot({ back }: { back: () => void }) {
  const emails = useEmails(), f = useForm<Record<string, string>>({ email: "" }), [busy, setBusy] = useState(false), [err, setErr] = useState(""), [sent, setSent] = useState("");
  const submit = async (e: React.FormEvent) => {
    e.preventDefault(); if (busy || !f.valid()) return; setBusy(true); setErr("");
    try { await send("/api/account/forgot", { body: f.v }); setSent(f.v.email.trim()); } catch (x) { setErr((x as Error).message); } setBusy(false);
  };
  const toLogin = <button type="button" className="btn o" onClick={back}>Back to log in</button>;
  if (emails === null) return <><h1>Forgot your password?</h1><p className="mut" role="status">One moment…</p></>;
  if (!emails) return <><h1>Forgot your password?</h1><p className="mut">Message us from your registered mobile number or email and we will help you get back in.</p><div className="row"><WaLink className="btn p" text="I forgot my account password."><Icon n="chat" />WhatsApp us</WaLink>{toLogin}</div></>;
  if (sent) return <><h1>Check your email</h1><p className="mut" role="status">If there is an account for {sent}, we have sent a link to choose a new password. It works for 15 minutes. Check your spam folder if you do not see it.</p><div className="row">{toLogin}<button type="button" className="lk" onClick={() => setSent("")}>Use another email</button></div></>;
  return <><h1>Forgot your password?</h1><p className="mut">Enter your email and we will send you a link to choose a new one.</p><form className="form one" noValidate ref={f.ref} onSubmit={submit}>{f.field("Email", "email", { type: "email", autoComplete: "email" })}{err && <p className="cerr" role="alert" style={{ margin: 0 }}>{err}</p>}<div className="row" style={{ margin: 0 }}><button className="btn p" disabled={busy}>{busy ? "Sending…" : "Send link"}</button>{toLogin}</div></form></>;
}
/** The page behind the link in the reset email. The token comes after the # in the address. */
export function ResetPassword() {
  const { enter } = useAccount(), router = useRouter(), [token, setToken] = useState<string | null>(null), [busy, setBusy] = useState(false), [err, setErr] = useState<{ m: string; s: number } | null>(null), [show, setShow] = useState(false);
  const f = useForm<Record<string, string>>({ password: "" });
  useEffect(() => { const read = () => { setErr(null); setToken(new URLSearchParams(location.hash.slice(1)).get("token") ?? ""); }; read(); addEventListener("hashchange", read); return () => removeEventListener("hashchange", read); }, []);
  const submit = async (e: React.FormEvent) => {
    e.preventDefault(); if (busy || !f.valid()) return; setBusy(true); setErr(null);
    try { await enter("reset", { token: token!, password: f.v.password }); router.replace("/account"); } catch (x) { setErr({ m: (x as Error).message, s: x instanceof CartError ? x.status : 0 }); setBusy(false); }
  };
  if (token === null) return <div className="w empty" style={{ minHeight: "50vh" }} />;
  if (!token || err?.s === 410) return <div className="w empty"><h1>This link does not work</h1><p style={{ marginTop: 10 }}>It has expired or was already used. Ask for a new one from the log in page.</p><div className="row"><Link className="btn p" href="/account?forgot">Get a new link</Link></div></div>;
  if (err?.s === 409) return <div className="w empty"><h1>Password changed</h1><p style={{ marginTop: 10 }}>Log in with your new password to continue.</p><div className="row"><Link className="btn p" href="/account">Log in</Link></div></div>;
  return <div className="w lg" style={{ gridTemplateColumns: "minmax(0,520px)", justifyContent: "center" }}><div className="lf"><h1>Choose a new password</h1><form className="form one" style={{ marginTop: 20 }} noValidate ref={f.ref} onSubmit={submit}>{f.field("New password", "password", { type: show ? "text" : "password", autoComplete: "new-password" }, "", "At least 8 characters")}<div className="pwr"><label className="ck"><input type="checkbox" checked={show} onChange={(e) => setShow(e.target.checked)} />Show password</label></div>{err && <p className="cerr" role="alert" style={{ margin: 0 }}>{err.m}</p>}<button className="btn p" disabled={busy}>{busy ? "Saving…" : "Save and log in"}</button></form></div></div>;
}
