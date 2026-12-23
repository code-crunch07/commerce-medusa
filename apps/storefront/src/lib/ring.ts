import { call } from "./cart-api";

/* Build your own ring: the choices, and how a design is written in a link. The shop server reads the same lists (apps/backend/src/lib/ring.ts) and works out the price. */
export type Ring = { style: string; band: string; shape: string; ct: number; col: string; k: string; from: string; q: string; size: string; text: string };
type Listed = Exclude<keyof Ring, "ct" | "text">;
export const LIST: Record<Listed, string[]> = { style: ["Solitaire", "Halo", "Three Stone"], band: ["Plain", "Pave", "Twist"], shape: ["Round", "Oval", "Cushion", "Emerald", "Pear", "Marquise"], col: ["Yellow", "Rose", "White"], k: ["14K", "18K"], from: ["Natural", "Lab grown"], q: ["G,H SI", "E,F VS", "E,F VVS"], size: ["8", "10", "12", "14", "16", "18", "20", "22"] };
export const START: Ring = { style: "Solitaire", band: "Plain", shape: "Round", ct: 1, col: "Yellow", k: "18K", from: "Natural", q: "E,F VS", size: "12", text: "" };
const KEYS: (keyof Ring)[] = ["style", "band", "shape", "ct", "col", "k", "from", "q", "size", "text"];
export const LONGEST = 18;
export const ringCode = (r: Ring) => KEYS.map((k) => (k === "text" || k === "ct" ? r[k] : LIST[k].indexOf(r[k]))).join("~");
export function readRing(code: string): Ring | null {
  const a = code.split("~"), r = { ...START } as Record<string, string | number>; if (a.length !== KEYS.length) return null;
  for (const [i, k] of KEYS.entries()) {
    if (k === "ct") { const c = +a[i]; if (!(c >= 0.3 && c <= 3)) return null; r.ct = c; } else if (k === "text") r.text = a[i].slice(0, LONGEST); else { const v = LIST[k][+a[i]]; if (!v) return null; r[k] = v; }
  }
  return r as unknown as Ring;
}
export const ringLink = (code: string) => `/build?ring=${encodeURIComponent(code)}`;
export type Quote = { ring: string; title: string; text: string; days: string | null; price: number; grams: number; small: number; /** Gold, diamonds, making and GST */ parts: number[] };
export const quote = async (r: Ring) => (await call(`/store/ring?ring=${encodeURIComponent(ringCode(r))}`)).quote as Quote;

/** Pictures of rings, drawn one after another on one hidden canvas and kept until the page is closed. */
const made = new Map<string, string>(); let queue: Promise<unknown> = Promise.resolve();
export type Cam = { yaw: number; pitch: number; zoom: number };
export function stills(rings: Ring[], cam: Cam, size: number): Promise<string[]> {
  const key = (r: Ring) => `${ringCode(r)}|${cam.yaw},${cam.pitch},${cam.zoom}|${size}`;
  const run = async () => {
    if (rings.some((r) => !made.has(key(r)))) {
      const { Ring3D } = await import("./ring3d"), live = Ring3D.create(document.createElement("canvas")); if (!live) return [];
      for (const r of rings) if (!made.has(key(r))) made.set(key(r), live.still({ ...r, text: "" }, cam, size));
      live.gl.getExtension("WEBGL_lose_context")?.loseContext();
    }
    return rings.map((r) => made.get(key(r))!);
  };
  const p = queue.then(run, run); queue = p.catch(() => {}); return p.catch(() => []);
}
