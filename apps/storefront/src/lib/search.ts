import "server-only";
import type { Product } from "./types";

/* Word search with spelling correction, tuned for port names */
function distance(a: string, b: string, max: number) {
  if (Math.abs(a.length - b.length) > max) return 9;
  const r = [...Array(b.length + 1).keys()];
  for (let i = 1; i <= a.length; i++) {
    let d = r[0]; r[0] = i;
    for (let j = 1; j <= b.length; j++) { const t = r[j]; r[j] = Math.min(r[j] + 1, r[j - 1] + 1, d + +(a[i - 1] !== b[j - 1])); d = t; }
  }
  return r[b.length];
}
const STOP = new Set(["to", "for", "with", "and", "the", "a", "of", "in"]);
const USBC = /usb[\s-]?c\b|type[\s-]?c\b/;
const stem = (t: string) => (t.length > 3 ? t.replace(/s$/, "") : t);
const hit = (p: Product, t: string) => p.words.some((w) => w.startsWith(t)) || (t.length > 2 && p.text.includes(t));

const vocab = new WeakMap<Product[], Map<string, number>>();
function words(products: Product[]) {
  let v = vocab.get(products);
  if (!v) { v = new Map(); for (const p of products) for (const w of p.words) if (w.length > 3) v.set(w, (v.get(w) || 0) + 1); vocab.set(products, v); }
  return v;
}

export function search(products: Product[], query: string): { results: Product[]; corrected: string } {
  const terms = query.slice(0, 120).toLowerCase().replace(new RegExp(USBC, "g"), "usb-c").split(/[^a-z0-9.-]+/).filter((t) => t && !STOP.has(t)).slice(0, 10);
  if (!terms.length) return { results: [], corrected: "" };
  const fixed = terms.map((t) => {
    if (t === "usb-c" || t.length < 4 || products.some((p) => hit(p, stem(t)))) return t;
    const max = t.length > 7 ? 2 : 1; let best = t, bd = 9, bn = 0;
    for (const [w, n] of words(products)) { const d = distance(t, w, max); if (d <= max && (d < bd || (d === bd && n > bn))) { best = w; bd = d; bn = n; } }
    return best;
  });
  const scored: [number, Product][] = [];
  next: for (const p of products) {
    let s = 0; const name = p.name.toLowerCase(), type = p.type.toLowerCase();
    for (const t of fixed) {
      if (t === "usb-c") { if (!USBC.test(p.text)) continue next; s += USBC.test(name) ? 6 : 2; continue; }
      const st = stem(t); if (!hit(p, st)) continue next;
      s += name.includes(st) ? 6 : type.includes(st) ? 4 : 2;
    }
    if (name.includes(fixed.join(" "))) s += 5;
    if (fixed.every((t) => t === "usb-c" || type.includes(stem(t)))) s += 4;
    scored.push([s + (p.rank ? 1 : 0), p]);
  }
  return { results: scored.sort((a, b) => b[0] - a[0]).map((x) => x[1]), corrected: scored.length && fixed.some((w, i) => w !== terms[i]) ? fixed.join(" ") : "" };
}

/* Which products connect one port to another */
const PORTS: Record<string, string> = {
  HDMI: "hdmi", "USB-C": "(?:usb[\\s-]?c|type[\\s-]?c)\\b", "USB-A": "usb(?![\\s-]?c\\b)(?![\\s\\d.]*type[\\s-]?c)", DisplayPort: "(?:display\\s?port|\\bdp\\b)", VGA: "vga", DVI: "dvi",
  "RCA / AV": "(?:\\brca|\\bav\\b)", Lightning: "lightning", "SATA drive": "(?:sata|hdd)", Ethernet: "(?:ethernet|rj45|\\blan\\b)", "3.5mm audio": "(?:3\\.5\\s?mm|aux)",
};
export type Pairs = Record<string, Record<string, Product[]>>;
const pairCache = new WeakMap<Product[], Pairs>();
export function connections(products: Product[]): Pairs {
  let out = pairCache.get(products);
  if (out) return out;
  out = {};
  for (const a in PORTS) for (const b in PORTS) if (a !== b) {
    const r = new RegExp(PORTS[a] + "(?:[^,|;]{0,22}?)\\s+to\\s+(?:[^,|;]{0,14}?)" + PORTS[b], "i");
    const l = products.filter((p) => r.test(p.fullName.slice(0, 110)));
    if (l.length) (out[a] ??= {})[b] = l;
  }
  pairCache.set(products, out);
  return out;
}
export function askedConnection(pairs: Pairs, s: string): [string, string] | null {
  for (const a in pairs) for (const b in pairs[a]) if (new RegExp("^\\s*" + PORTS[a] + ".{0,12}\\bto\\b\\s*" + PORTS[b], "i").test(s)) return [a, b];
  return null;
}
const NAMED: Record<string, RegExp> = { HDMI: /hdmi/i, "USB-C": /usb[ -]?c\b|type[ -]?c\b/i, "USB-A": /usb ?(3\.0)?(?![ -]?c\b)(?! type)/i, DisplayPort: /display ?port|\bdp\b/i, DVI: /dvi/i, VGA: /vga/i, "RCA / AV": /rca|\bav\b/i };
/** Only products whose name lists the ports in this order */
export const exactDirection = (pairs: Pairs, f: string, t: string) =>
  (pairs[f]?.[t] ?? []).filter((p) => {
    const [a, ...b] = p.name.split(/\bto\b/i);
    return b.length && NAMED[f]?.test(a) && NAMED[t]?.test(b.join(" ")) && !(f === "USB-A" && NAMED["USB-C"].test(a)) && !p.soldOut;
  }).sort((a, b) => +/hub/i.test(a.name) - +/hub/i.test(b.name));
