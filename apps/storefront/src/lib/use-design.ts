"use client";
import { useSyncExternalStore } from "react";
import { DEFAULTS, EVENT, STORE, type Design } from "./design";

type W = Window & { __design?: Design; __applyDesign?: (d: Design) => Design };
const listen = (f: () => void) => { addEventListener(EVENT, f); return () => removeEventListener(EVENT, f); };
/** The design being tried on the demo website. On a real shop this is always the normal design. */
export const useDesign = () => useSyncExternalStore(listen, () => (window as W).__design ?? DEFAULTS, () => DEFAULTS);
export function setDesign(d: Design) {
  (window as W).__applyDesign?.(d); dispatchEvent(new Event(EVENT));
  try { localStorage.setItem(STORE, JSON.stringify(d)); } catch { /* private mode: lasts until the page is reloaded */ }
}
const lum = (h: string) => { const c = [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16) / 255).map((v) => (v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4)); return 0.2126 * c[0] + 0.7152 * c[1] + 0.0722 * c[2]; };
/** Darkens a brand colour just enough for white text on it to stay readable. */
export const readable = (hex: string) => { let h = hex; while (1.05 / (lum(h) + 0.05) < 4.5) h = "#" + [1, 3, 5].map((i) => Math.floor(parseInt(h.slice(i, i + 2), 16) * 0.95).toString(16).padStart(2, "0")).join(""); return h.toUpperCase(); };
