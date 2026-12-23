"use client";
import { useEffect, useRef, useState } from "react";
import type { Finder } from "@/lib/hand";
import { LIST, type Ring } from "@/lib/ring";
import type { Live } from "@/lib/ring3d";
import { between, calmer, FINGERS, lightAt, STILL, wornAt, type Hand, type Nudge } from "@/lib/try-on";
import { useShop } from "../shop";
import { press } from "./shared";

const MOST = 1600, LIVE = 960; // the longest side of a photo and of a camera picture
type Shot = { c: HTMLCanvasElement; t: number };
type Mode = "ask" | "wait" | "camera" | "photo";
/** The customer's picture with the ring drawn on it. Nothing here leaves the device. */
class Mirror {
  under = document.createElement("canvas"); over = document.createElement("canvas"); live: Live | null = null; finder: Finder | null = null; hand: Hand | null = null; finger = 2; nudge: Nudge = STILL; video: HTMLVideoElement | null = null; raf = 0; off = false; missed = 0; busy = false; line: Shot[] = []; spare: HTMLCanvasElement[] = []; keys: { t: number; hand: Hand | null }[] = []; late = 0; light = 1; last = -1; tick = 0; lit = 1; small: CanvasRenderingContext2D; seen: (h: boolean) => void = () => {}; palm: (on: boolean) => void = () => {};
  constructor(public c: HTMLCanvasElement) { const s = document.createElement("canvas"); s.width = s.height = 12; this.small = s.getContext("2d", { willReadFrequently: true })!; }
  async open(ring: Ring) { const [{ Ring3D }, { handFinder }] = await Promise.all([import("@/lib/ring3d"), import("@/lib/hand")]); this.live ??= Ring3D.create(this.over); if (!this.live) throw Error("Your browser cannot draw the ring in 3D. Try a newer browser."); this.live.set(ring); if (!this.finder) { const f = await handFinder(); if (this.off) f?.stop(); else this.finder = f; } }
  take(src: CanvasImageSource, w: number, h: number, flip: boolean) {
    const k = Math.min(1, (this.video ? LIVE : MOST) / Math.max(w, h)), W = Math.round(w * k), H = Math.round(h * k), g = this.under.getContext("2d")!;
    if (this.under.width !== W || this.under.height !== H) for (const c of [this.under, this.over, this.c]) { c.width = W; c.height = H; }
    g.setTransform(flip ? -1 : 1, 0, 0, 1, flip ? W : 0, 0); g.drawImage(src, 0, 0, W, H); g.setTransform(1, 0, 0, 1, 0, 0);
  }
  draw() {
    const { c, under, hand, nudge } = this, g = c.getContext("2d")!; if (!under.width || !this.live) return; g.drawImage(under, 0, 0); if (this.video && !hand) return;
    const p = wornAt(hand, this.finger, nudge, c.width, c.height), l = this.video && this.tick++ % 8 ? this.lit : (this.lit = lightAt(this.small, under, p)); this.palm(!!hand && p.Y[2] < -0.15); this.light = this.video ? this.light + (l - this.light) * 0.15 : l; this.live.wear({ ...p, L: this.light }, c.width, c.height); g.drawImage(this.over, 0, 0);
  }
  /** The camera is shown a moment late. By then the hand is known before and after every picture, so the ring stays on the finger while the video runs smoothly. */
  roll = () => {
    const v = this.video; if (this.off || !v) return; this.raf = requestAnimationFrame(this.roll); if (v.readyState < 2 || document.hidden) return; const now = performance.now();
    if (v.currentTime !== this.last && this.line.length < 12) {
      this.last = v.currentTime; this.take(v, v.videoWidth, v.videoHeight, v.dataset.flip === "1"); const { width, height } = this.under; if (!this.finder) return this.draw();
      const c = this.spare.pop() ?? document.createElement("canvas"); if (c.width !== width || c.height !== height) { c.width = width; c.height = height; } c.getContext("2d")!.drawImage(this.under, 0, 0); this.line.push({ c, t: now }); if (!this.busy) void this.look(c, now, v);
    }
    const until = this.keys.at(-1)?.t ?? -1; let show: Shot | null = null; while (this.line.length && this.line[0].t <= until && now - this.line[0].t >= this.late) { if (show) this.spare.push(show.c); show = this.line.shift()!; } if (!show) return;
    while (this.keys.length > 2 && this.keys[1].t <= show.t) this.keys.shift(); const [a, b] = this.keys; this.hand = b ? between(a.hand, b.hand, (show.t - a.t) / (b.t - a.t)) : a.hand; this.seen(!!this.hand);
    this.under.getContext("2d")!.drawImage(show.c, 0, 0); this.spare.push(show.c); this.draw();
  };
  async look(c: HTMLCanvasElement, t: number, v: HTMLVideoElement) {
    this.busy = true; const h = (await this.finder!.find(c, true)) ?? null; this.busy = false; if (this.video !== v || this.off) return;
    const old = this.keys.at(-1), hand = h ? calmer(old?.hand ?? null, h) : ++this.missed > 3 ? null : (old?.hand ?? null); if (h) this.missed = 0; this.keys.push({ t, hand });
    if (old) this.late += (Math.min(600, performance.now() - old.t) - this.late) * (this.late ? 0.2 : 1);
  }
  still() { cancelAnimationFrame(this.raf); this.line = []; this.keys = []; this.spare = []; this.late = 0; this.last = -1; this.missed = 0; if (this.video) for (const t of (this.video.srcObject as MediaStream).getTracks()) t.stop(); this.video = null; }
  stop() { this.off = true; this.still(); this.finder?.stop(); this.live?.gl.getExtension("WEBGL_lose_context")?.loseContext(); }
}
const SAY: Record<string, string> = { NotAllowedError: "The camera is blocked for this website. Allow it in your browser's settings, or choose a photo instead.", NotFoundError: "No camera was found. Choose a photo instead.", NotReadableError: "Another app is using the camera. Close it, or choose a photo instead." };

export function RingTry({ ring, set, close }: { ring: Ring; set: (c: Partial<Ring>) => void; close: () => void }) {
  const { toast } = useShop(), box = useRef<HTMLDialogElement>(null), canvas = useRef<HTMLCanvasElement>(null), file = useRef<HTMLInputElement>(null), at = useRef<Mirror | null>(null), drag = useRef<{ x: number; y: number; n: Nudge } | null>(null), mine = useRef(0);
  const [mode, setMode] = useState<Mode>("ask"), [err, setErr] = useState(""), [found, setFound] = useState(false), [finger, setFinger] = useState(2), [n, setN] = useState<Nudge>(STILL), [front, setFront] = useState(false), [auto, setAuto] = useState(false), [palm, setPalm] = useState(false);
  useEffect(() => { const m = new Mirror(canvas.current!), d = box.current!; m.seen = setFound; m.palm = setPalm; at.current = m; if (!d.open) d.showModal(); return () => { mine.current++; m.stop(); }; }, []);
  useEffect(() => { const m = at.current!; m.finger = finger; m.nudge = n; if (m.live) { m.live.set(ring); if (!m.video) m.draw(); } }, [ring, finger, n]);
  /** Starts something slow, and forgets it if the customer has moved on in the meantime. */
  const begin = async (work: (m: Mirror, on: () => boolean) => Promise<void>) => {
    const m = at.current!, id = ++mine.current, on = () => id === mine.current && !m.off; m.still(); m.hand = null; setFound(false); setErr(""); setN(STILL); m.nudge = STILL; setMode("wait");
    try { await m.open(ring); if (!on()) return; setAuto(!!m.finder); await work(m, on); } catch (e) { if (on()) { m.still(); setErr(SAY[(e as Error).name] ?? ((e as Error).message || "That did not work. Please try again.")); setMode("ask"); } }
  };
  const camera = (mirror: boolean) => begin(async (m, on) => {
    if (!navigator.mediaDevices?.getUserMedia) throw Error("Your browser does not let this website use the camera. Choose a photo instead.");
    const s = await navigator.mediaDevices.getUserMedia({ audio: false, video: { facingMode: mirror ? "user" : "environment", width: { ideal: 1280 }, height: { ideal: 720 } } }); if (!on()) return s.getTracks().forEach((t) => t.stop());
    const v = document.createElement("video"), facing = s.getVideoTracks()[0].getSettings().facingMode; v.playsInline = v.muted = true; v.srcObject = s; m.video = v; v.dataset.flip = facing === "environment" ? "0" : "1"; setFront(mirror); await v.play(); if (!on()) return; setMode("camera"); m.roll();
  });
  const photo = (f: File) => begin(async (m, on) => {
    const url = URL.createObjectURL(f), i = new Image(); i.src = url;
    try { await i.decode(); } catch { throw Error("This photo cannot be opened. Choose a JPG, PNG or WebP photo."); } finally { URL.revokeObjectURL(url); } if (!on()) return;
    m.take(i, i.naturalWidth, i.naturalHeight, false); m.hand = (await m.finder?.find(m.under, false)) ?? null; if (!on()) return; setFound(!!m.hand); setMode("photo"); m.draw();
  });
  const snap = async () => { const m = at.current!, id = mine.current; m.still(); setMode("photo"); m.hand = (await m.finder?.find(m.under, false)) ?? m.hand; if (id !== mine.current || m.off) return; setFound(!!m.hand); m.draw(); };
  const save = () => canvas.current!.toBlob((b) => { if (!b) return; const a = document.createElement("a"), u = URL.createObjectURL(b); a.href = u; a.download = "my-ring.jpg"; a.click(); setTimeout(() => URL.revokeObjectURL(u), 9000); toast("Picture saved"); }, "image/jpeg", 0.92);
  const again = () => { mine.current++; at.current!.still(); setErr(""); setMode("ask"); };
  const Slide = ({ k, t, lo, hi, by }: { k: "size" | "turn" | "lean"; t: string; lo: number; hi: number; by: number }) => <label className="x-ts"><span>{t}</span><input className="x-bc" type="range" min={lo} max={hi} step={by} value={n[k]} style={{ "--p": `${((n[k] - lo) / (hi - lo)) * 100}%` } as React.CSSProperties} onChange={(e) => setN({ ...n, [k]: +e.target.value })} /></label>;
  const shown = mode === "camera" || mode === "photo", tip = mode === "wait" ? "Getting ready…" : mode === "camera" ? (!auto ? "Hold your hand in the middle, then take the picture" : found ? (palm ? "Turn your hand over to see the front of the ring" : "") : "Show the back of your hand, fingers a little apart") : mode === "photo" && !found && !n.dx && !n.dy ? "Drag the ring onto your finger" : mode === "photo" && found && palm ? "This is the palm side. Slide Turn to bring the front of the ring round" : "";
  return <dialog className="x-try" ref={box} aria-labelledby="x-trt" onClose={close} onClick={(e) => { if (e.target === box.current) box.current.close(); }}>
    <div className="x-tr"><div className={`x-tv${shown ? "" : " x-no"}`}>
      <canvas ref={canvas} role="img" aria-label="Your hand with the ring on it" hidden={!shown}
        onPointerDown={(e) => { if (mode !== "photo") return; drag.current = { x: e.clientX, y: e.clientY, n }; e.currentTarget.setPointerCapture(e.pointerId); }}
        onPointerMove={(e) => { const d = drag.current, b = e.currentTarget.getBoundingClientRect(); if (d) setN({ ...d.n, dx: d.n.dx + (e.clientX - d.x) / b.width, dy: d.n.dy + (e.clientY - d.y) / b.width }); }} onPointerUp={() => { drag.current = null; }} onPointerCancel={() => { drag.current = null; }} />
      {!shown && <svg viewBox="0 0 200 240" aria-hidden="true"><path d="M62 232V176L30 138c-8-10 4-22 14-14l22 20V54c0-13 19-13 19 0v58-82c0-13 20-13 20 0v82-74c0-13 19-13 19 0v78-50c0-12 18-12 18 0v88c0 34-10 44-10 78" /><path className="x-tg" d="M105 92h19M105 98h19M114.5 90l-7-8 7-8 7 8z" /></svg>}
      <p className="x-tt" role="status">{tip}</p></div>
      <div className="x-tc"><h2 id="x-trt">See It on Your Hand</h2>
        {!shown && <><p>Your ring, drawn in 3D on your own finger. The back of your hand works best, in good light, with your fingers a little apart.</p>{err && <p className="x-te" role="alert">{err}</p>}
          <button type="button" className="x-btn" disabled={mode === "wait"} onClick={() => camera(false)}>Use the camera</button><button type="button" className="x-btn x-ol" disabled={mode === "wait"} onClick={() => file.current!.click()}>Choose a photo</button>
          <p className="x-tn">Your picture stays on this device. It is never sent to us or anyone else.</p></>}
        {shown && <>
          <div role="group" aria-label="Gold"><h3>Gold</h3><div className="x-tm">{LIST.col.map((x) => <button key={x} {...press(ring.col === x)} onClick={() => set({ col: x })}><i className={`x-g${x[0]}`} />{x}</button>)}</div></div>
          {(mode === "camera" ? auto : found) && <div role="group" aria-label="Finger"><h3>Finger</h3><div className="x-tf">{FINGERS.map((x, i) => <button key={x} {...press(finger === i)} onClick={() => setFinger(i)}>{x}</button>)}</div></div>}
          {mode === "photo" && <div role="group" aria-label="Adjust the ring"><h3>Adjust</h3>{Slide({ k: "size", t: "Size", lo: 0.4, hi: 2.6, by: 0.02 })}{Slide({ k: "lean", t: "Angle", lo: -90, hi: 90, by: 1 })}{Slide({ k: "turn", t: "Turn", lo: -180, hi: 180, by: 2 })}</div>}
          <div className="x-ta">{mode === "camera" ? <><button type="button" className="x-btn" onClick={snap}>Take the picture</button><button type="button" className="x-tl" onClick={() => camera(!front)}>Switch camera</button></> : <><button type="button" className="x-btn" onClick={save}>Save the picture</button><button type="button" className="x-tl" onClick={() => setN(STILL)}>Put the ring back</button></>}<button type="button" className="x-tl" onClick={again}>Start over</button></div>
          <p className="x-tn">The ring is shown to fit your finger, so its size here is a guide. Your picture stays on this device.</p></>}
      </div><button type="button" className="x-ic x-tx" aria-label="Close" onClick={() => box.current!.close()}><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M5 5l14 14M19 5L5 19" /></svg></button></div>
    <input ref={file} type="file" accept="image/*" hidden onChange={(e) => { const f = e.target.files?.[0]; e.target.value = ""; if (f) void photo(f); }} /></dialog>;
}
