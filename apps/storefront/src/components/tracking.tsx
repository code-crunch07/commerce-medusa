"use client";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useState } from "react";
import { useFeatures } from "@/lib/features";

const KEY = "etzin_consent";
/** These addresses open someone's order, account or email link, so they are never sent to an outside service. */
const PRIVATE = /^\/(order|account|reset-password|newsletter|track)(\/|$)/;
/* eslint-disable @typescript-eslint/no-explicit-any */
function ga(id: string) {
  if (window.gtag) return; const w = window as any; w.dataLayer = w.dataLayer || []; window.gtag = function () { w.dataLayer.push(arguments); };
  window.gtag("js", new Date()); window.gtag("set", { page_location: location.origin + location.pathname }); window.gtag("config", id, { send_page_view: false });
  const s = document.createElement("script"); s.async = true; s.src = `https://www.googletagmanager.com/gtag/js?id=${encodeURIComponent(id)}`; document.head.append(s);
}
function pixel(id: string) {
  if (window.fbq) return; const w = window as any, n: any = (w.fbq = function (...a: unknown[]) { if (n.callMethod) n.callMethod(...a); else n.queue.push(a); }); w._fbq = n; n.push = n; n.loaded = true; n.version = "2.0"; n.queue = []; n.disablePushState = true;
  const s = document.createElement("script"); s.async = true; s.src = "https://connect.facebook.net/en_US/fbevents.js"; document.head.append(s); window.fbq!("set", "autoConfig", false, id); window.fbq!("init", id);
}
/** Microsoft Clarity. It is stopped on private pages and started again when the visitor leaves them. */
function clarity(id: string) {
  if (window.clarity) return; const w = window as any; w.clarity = function (...a: unknown[]) { (w.clarity.q = w.clarity.q || []).push(a); };
  const s = document.createElement("script"); s.async = true; s.src = `https://www.clarity.ms/tag/${encodeURIComponent(id)}`; document.head.append(s); window.clarity!("consent");
}
export function Tracking() {
  const f = useFeatures(), path = usePathname(), [ok, setOk] = useState<"yes" | "no" | "ask" | null>(null), on = !!(f?.ga4 || f?.meta || f?.clarity);
  useEffect(() => { const read = () => { if (window.parent !== window) return setOk("no"); /* the preview in the admin */ try { const v = localStorage.getItem(KEY); setOk(v === "yes" || v === "no" ? v : "ask"); } catch { setOk("no"); } }; read(); addEventListener("etzin:cookies", read); return () => removeEventListener("etzin:cookies", read); }, []);
  useEffect(() => {
    if (window.clarity) window.clarity(PRIVATE.test(path) ? "stop" : "start");
    if (!on || ok !== "yes" || PRIVATE.test(path)) return;
    if (f!.ga4) { ga(f!.ga4); const page_location = location.origin + path; window.gtag!("set", { page_location }); window.gtag!("event", "page_view", { page_location, page_title: document.title }); }
    if (f!.meta) { pixel(f!.meta); window.fbq!("track", "PageView"); }
    if (f!.clarity) clarity(f!.clarity);
  }, [on, ok, path, f]);
  const answer = (v: "yes" | "no") => { try { localStorage.setItem(KEY, v); } catch { /* private mode */ } setOk(v); };
  if (!on || ok !== "ask") return null;
  return <aside className="ckb" aria-label="Cookies"><p>We would like to use cookies to see which pages and ads are useful. The shop works the same either way. <Link className="lk" href="/help/privacy-policy">Privacy policy</Link></p><div className="row"><button className="btn o" onClick={() => answer("no")}>Decline</button><button className="btn o" onClick={() => answer("yes")}>Accept</button></div></aside>;
}
/** In the footer, so the choice can be changed later. A reload makes sure anything already loaded is gone. */
export function CookieChoice() {
  const f = useFeatures(); if (!f?.ga4 && !f?.meta && !f?.clarity) return null;
  return <button onClick={() => { try { const had = localStorage.getItem(KEY) === "yes"; localStorage.removeItem(KEY); if (had) return location.reload(); } catch { /* private mode */ } dispatchEvent(new Event("etzin:cookies")); }}>Cookie choices</button>;
}
