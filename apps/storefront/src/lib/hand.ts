import type { Hand } from "./try-on";

export type Finder = { find(c: HTMLCanvasElement, live: boolean): Promise<Hand | null>; stop(): void };
type Answer = { id: number; ok: boolean; hand?: Hand | null };
/** Finds a hand in a picture, on the customer's own device (public/hand/worker.js). Null when the browser cannot do it: the customer then places the ring. */
export async function handFinder(): Promise<Finder | null> {
  try {
    const w = new Worker("/hand/worker.js", { type: "module" }), wait = new Map<number, (a: Answer) => void>(); let n = 0, dead = false;
    const end = () => { dead = true; w.terminate(); for (const [id, f] of wait) f({ id, ok: false }); wait.clear(); };
    const ask = (m: { pic?: ImageBitmap; live?: boolean }) => new Promise<Answer>((done) => { const id = ++n; if (dead) return done({ id, ok: false }); wait.set(id, done); w.postMessage({ id, ...m }, m.pic ? [m.pic] : []); });
    w.onmessage = ({ data }: MessageEvent<Answer>) => { wait.get(data.id)?.(data); wait.delete(data.id); }; w.onerror = end;
    const slow = setTimeout(end, 60000), ready = (await ask({})).ok; clearTimeout(slow); if (!ready) { end(); return null; }
    return { find: async (c, live) => { if (dead) return null; const k = Math.min(1, (live ? 512 : 1280) / Math.max(c.width, c.height)), pic = await createImageBitmap(c, { resizeWidth: Math.round(c.width * k), resizeHeight: Math.round(c.height * k) }); return (await ask({ pic, live })).hand ?? null; }, stop: end };
  } catch { return null; }
}
