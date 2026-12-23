"use client";
import { createContext, useContext, useSyncExternalStore } from "react";
import { DEFAULTS, EVENT, marks, OPTIONS, STORE, type Design } from "./design";

type W = Window & { __design?: Design };
const listen = (f: () => void) => { addEventListener(EVENT, f); return () => removeEventListener(EVENT, f); };
/** The design saved in the admin. */
export const Base = createContext<Design>(DEFAULTS);
/** The design in use: the saved one, unless this page is trying another (the demo website, or the preview in the admin). */
export const useDesign = () => { const base = useContext(Base); return useSyncExternalStore(listen, () => (window as W).__design ?? base, () => base); };
/** Shows a design on this page only. */
export function tryDesign(d: Design) {
  const html = document.documentElement, on = marks(d);
  for (const k of Object.keys(OPTIONS)) { const v = on[`data-d-${k}`]; if (v) html.setAttribute(`data-d-${k}`, v); else html.removeAttribute(`data-d-${k}`); }
  html.style.setProperty("--brand", d.brand); (window as W).__design = d; dispatchEvent(new Event(EVENT));
}
/** On the demo website: shows a design and remembers it in this browser. Null goes back to the shop's own design. */
export function setDesign(d: Design | null, base: Design) {
  tryDesign(d ?? base);
  try { if (d) localStorage.setItem(STORE, JSON.stringify(d)); else localStorage.removeItem(STORE); } catch { /* private mode: lasts until the page is reloaded */ }
}
const lum = (h: string) => { const c = [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16) / 255).map((v) => (v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4)); return 0.2126 * c[0] + 0.7152 * c[1] + 0.0722 * c[2]; };
/** Darkens a brand colour just enough for white text on it to stay readable. */
export const readable = (hex: string) => { let h = hex; while (1.05 / (lum(h) + 0.05) < 4.5) h = "#" + [1, 3, 5].map((i) => Math.floor(parseInt(h.slice(i, i + 2), 16) * 0.95).toString(16).padStart(2, "0")).join(""); return h.toUpperCase(); };
