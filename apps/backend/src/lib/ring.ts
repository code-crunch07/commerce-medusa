import { invalid } from "./fields";
import { integration, type Values } from "./integrations";

/* Build your own ring. The website sends only the choices; the price is always worked out here, from the rates under Integrations in the admin.
 * The order of the choices is the same in apps/storefront/src/lib/ring.ts: only ever add to the end of a list, or saved links change. */
const LIST = {
  style: ["Solitaire", "Halo", "Three Stone"], band: ["Plain", "Pave", "Twist"], shape: ["Round", "Oval", "Cushion", "Emerald", "Pear", "Marquise"], colour: ["Yellow", "Rose", "White"],
  purity: ["14K", "18K"], origin: ["Natural", "Lab grown"], quality: ["G,H SI", "E,F VS", "E,F VVS"], size: ["8", "10", "12", "14", "16", "18", "20", "22"],
} as const;
type Key = keyof typeof LIST;
export type Ring = Record<Key, string> & { carat: number; text: string };
const ORDER = ["style", "band", "shape", "carat", "colour", "purity", "origin", "quality", "size", "text"] as const;

/** Reads a design such as "0~0~0~1~0~1~0~1~2~Asha". */
export function readRing(code: string): Ring {
  const a = code.split("~"), bad = () => invalid("This ring could not be read. Open the ring builder and choose again."), out = {} as Record<string, string | number>;
  if (a.length !== ORDER.length || code.length > 120) throw bad();
  ORDER.forEach((k, i) => {
    if (k === "carat") { const c = Math.round(+a[i] * 20) / 20; if (!(c >= 0.3 && c <= 3)) throw bad(); out[k] = c; return; }
    if (k === "text") { out[k] = Array.from(a[i].replace(/[\p{Cc}\p{Cf}<>]/gu, "")).slice(0, 18).join("").trim(); return; }
    const v = /^\d$/.test(a[i]) ? LIST[k][+a[i]] : undefined; if (!v) throw bad(); out[k] = v;
  });
  // A twisted band has no flat inside to engrave.
  if (out.band === "Twist") out.text = "";
  return out as unknown as Ring;
}
export const ringCode = (r: Ring) => ORDER.map((k) => (k === "carat" ? r.carat : k === "text" ? r.text : (LIST[k] as readonly string[]).indexOf(r[k]))).join("~");

/* Measured on the 3D rings of the website: cubic centimetres of metal, and carats of small diamonds, at 0.3, 1, 2 and 3 carats in size 12. Then the extra metal per step of ring size. */
const AT = [0.3, 1, 2, 3], BUILD: Record<string, [number[], number[], number]> = {
  "Solitaire Plain": [[0.194, 0.201, 0.21, 0.22], [0, 0, 0, 0], 0.0033], "Solitaire Pave": [[0.186, 0.193, 0.203, 0.213], [0.168, 0.168, 0.153, 0.153], 0.0031], "Solitaire Twist": [[0.157, 0.164, 0.173, 0.184], [0, 0, 0, 0], 0.002],
  "Halo Plain": [[0.217, 0.234, 0.25, 0.265], [0.117, 0.151, 0.184, 0.201], 0.0032], "Halo Pave": [[0.21, 0.226, 0.242, 0.257], [0.285, 0.303, 0.337, 0.354], 0.0031], "Halo Twist": [[0.181, 0.197, 0.214, 0.229], [0.117, 0.151, 0.184, 0.201], 0.002],
  "Three Stone Plain": [[0.213, 0.23, 0.252, 0.277], [0, 0, 0, 0], 0.0034], "Three Stone Pave": [[0.205, 0.222, 0.244, 0.269], [0.153, 0.153, 0.137, 0.137], 0.0032], "Three Stone Twist": [[0.176, 0.193, 0.216, 0.24], [0, 0, 0, 0], 0.0021],
};
const between = (l: number[], c: number) => { const i = c < 1 ? 0 : c < 2 ? 1 : 2; return l[i] + ((l[i + 1] - l[i]) * (c - AT[i])) / (AT[i + 1] - AT[i]); };
/** Grams of one cubic centimetre. */ const DENSITY: Record<string, number> = { "14K": 13.1, "18K": 15.5 };
const QUALITY: Record<string, number> = { "G,H SI": 0.78, "E,F VS": 1, "E,F VVS": 1.28 }, SHAPE: Record<string, number> = { Round: 1.15, Oval: 1, Cushion: 0.92, Emerald: 0.95, Pear: 0.96, Marquise: 0.94 };
export const RING_GST = 3;

export function priceRing(r: Ring, rates: Values) {
  const n = (k: string) => Number(rates[k]), lab = r.origin === "Lab grown" ? n("lab") / 100 : 1, [metal, melee, perSize] = BUILD[`${r.style} ${r.band}`], small = between(melee, r.carat);
  const grams = (between(metal, r.carat) + (Number(r.size) - 12) * perSize) * DENSITY[r.purity] * 0.62 + 0.5, stone = (c: number, shape: number) => n("diamond") * c ** 1.65 * QUALITY[r.quality] * shape * lab;
  const gold = grams * n(r.purity === "14K" ? "gold_14" : "gold_18"), diamonds = stone(r.carat, SHAPE[r.shape]) + (r.style === "Three Stone" ? 2 * stone(r.carat * 0.29, 1) : 0) + small * n("small") * (lab < 1 ? 0.4 : 1);
  const making = n("making") + (gold * n("making_percent")) / 100 + small * n("setting"), before = gold + diamonds + making, price = Math.round(before * (1 + RING_GST / 100));
  return { price, grams: Math.round(grams * 10) / 10, small: Math.round(small * 100) / 100, parts: [gold, diamonds, making].map(Math.round).concat(price - Math.round(gold) - Math.round(diamonds) - Math.round(making)) };
}
const band = (r: Ring) => (r.band === "Pave" ? "pavé" : r.band.toLowerCase());
export const ringTitle = (r: Ring) => `${r.shape}${r.shape === "Emerald" ? " Cut" : ""} ${r.style} Ring`;
/** Everything the workshop needs, in one line. It is shown in the cart, on the order, in emails and on the invoice. */
export const ringText = (r: Ring) => `${r.carat.toFixed(2)} ct ${r.origin.toLowerCase()} diamond, ${r.shape.toLowerCase()} cut, ${r.quality}, ${band(r)} band, ${r.purity} ${r.colour.toLowerCase()} gold, size ${r.size}${r.text ? `, engraved “${r.text}”` : ""}`;

/** The rates, when the ring builder is switched on. */
export async function ringRates() { const v = await integration("ring"); if (!v) throw invalid("The ring builder is not switched on in this shop."); return v; }
export async function quoteRing(code: string) {
  const rates = await ringRates(), ring = readRing(code);
  return { ring: ringCode(ring), title: ringTitle(ring), text: ringText(ring), days: rates.days ?? null, ...priceRing(ring, rates) };
}
