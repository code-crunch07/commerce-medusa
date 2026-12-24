"use client";
import { useEffect, useRef, useState } from "react";
import { rs } from "@/lib/format";
import { LIST, LONGEST, quote, ringCode, ringLink, START, stills, type Quote, type Ring } from "@/lib/ring";
import type { Cam, Live } from "@/lib/ring3d";
import { useShop } from "../shop";
import { FindSize } from "../ring-sizer";
import { PinCheck, Split } from "./buy-parts";
import { Cut } from "./ring-parts";
import { RingTry } from "./ring-try";
import { calm, press, Styled } from "./shared";

/* eslint-disable @next/next/no-img-element */
const STEPS = ["Setting", "Diamond", "Gold", "Finish"], nm = (x: string) => (x === "Pave" ? "Pavé" : x);
const SAY: Record<string, string> = { Solitaire: "One stone, nothing else", Halo: "A circle of small diamonds", "Three Stone": "Past, present, future", Plain: "Smooth and polished", Pave: "Diamonds along the band", Twist: "Two strands, wound together", Round: "The brightest of them all.", Oval: "Looks larger than its weight.", Cushion: "Soft corners, old-world glow.", Emerald: "Long, clean steps.", Pear: "Round at one end, a point at the other.", Marquise: "The longest look for its weight.", Natural: "Mined, rarer", "Lab grown": "Same stone, lower price", "G,H SI": "Bright", "E,F VS": "Whiter", "E,F VVS": "The finest", "14K": "Harder, for daily wear", "18K": "Richer colour" };
type View = Required<Cam>;
const VIEW: View[] = [{ yaw: 0.5, pitch: 0.5, zoom: 1, ty: 0 }, { yaw: 0.25, pitch: 1.02, zoom: 1.45, ty: 4.5 }, { yaw: 0.75, pitch: 0.34, zoom: 1, ty: 0 }, { yaw: 0.18, pitch: 0.62, zoom: 0.96, ty: 0 }];
const LOOK: Record<string, View> = { Front: { yaw: 0, pitch: 0.12, zoom: 1, ty: 0 }, Above: { yaw: 0, pitch: 1.35, zoom: 1.35, ty: 3 }, Side: { yaw: 1.45, pitch: 0.16, zoom: 1, ty: 0 }, Close: { yaw: 0.35, pitch: 0.85, zoom: 2, ty: 6 } };
/** The stone's size in millimetres, from its weight. */
const WIDE: Record<string, [number, number]> = { Round: [3.25, 1], Oval: [2.85, 1.36], Cushion: [2.85, 1], Emerald: [2.5, 1.4], Pear: [2.75, 1.43], Marquise: [2.35, 2] };
const mm = (r: Ring) => { const [w, l] = WIDE[r.shape], a = w * r.ct ** (1 / 3) * 2; return l === 1 ? `${a.toFixed(1)} mm across` : `${(a * l).toFixed(1)} by ${a.toFixed(1)} mm`; };
const Box = ({ t, r, children }: { t: string; r?: React.ReactNode; children: React.ReactNode }) => <div className="x-opt" role="group" aria-label={t}><div className="x-lg">{t}<span>{r}</span></div>{children}</div>;

/** The live ring. It is drawn only while something moves. */
class Stage {
  cam: View = { ...VIEW[0] }; to: View | null = null; idle = true; live: Live | null = null; raf = 0; off = false;
  constructor(public c: HTMLCanvasElement) {}
  paint() { const c = this.c, d = Math.min(devicePixelRatio || 1, 2), w = Math.round(c.clientWidth * d), h = Math.round(c.clientHeight * d); if (!this.live || !w || !h) return; if (c.width !== w || c.height !== h) { c.width = w; c.height = h; } this.live.render(this.cam); }
  wake = () => { if (!this.raf && !this.off) this.raf = requestAnimationFrame(this.frame); };
  frame = () => {
    this.raf = 0; if (document.hidden || this.off) return; let more = false; const { cam, to } = this;
    if (to) { let far = 0; for (const k of Object.keys(to) as (keyof View)[]) { const e = to[k] - cam[k]; far = Math.max(far, Math.abs(e)); cam[k] += calm() ? e : e * 0.11; } if (far < 0.002) { Object.assign(cam, to); this.to = null; } more = true; } else if (this.idle && !calm()) { cam.yaw += 0.0035; more = true; }
    this.paint(); if (more) this.wake();
  };
  stop() { this.off = true; cancelAnimationFrame(this.raf); this.live?.gl.getExtension("WEBGL_lose_context")?.loseContext(); }
}
export function RingBuilder({ start }: { start: Partial<Ring> | null }) {
  const { addRing, openCart, toast } = useShop(), [r, setR] = useState<Ring>({ ...START, ...start }), [step, setStep] = useState(start && Object.keys(start).length === 1 ? 1 : 0), [look, setLook] = useState(""), [hint, setHint] = useState(true), [flat, setFlat] = useState(false), [ready, setReady] = useState(false);
  const [sum, setSum] = useState<Quote | null>(null), [err, setErr] = useState(""), [pics, setPics] = useState<Record<string, string>>({}), [busy, setBusy] = useState(false), [worn, setWorn] = useState(false);
  const canvas = useRef<HTMLCanvasElement>(null), stage = useRef<Stage | null>(null), drag = useRef<{ x: number; y: number; yaw: number; pitch: number } | null>(null), panel = useRef<HTMLDivElement>(null), now = useRef(r); now.current = r;
  const code = ringCode(r), set = (c: Partial<Ring>) => setR((x) => ({ ...x, ...c }));
  useEffect(() => {
    const c = canvas.current!, s = new Stage(c); stage.current = s; Object.assign(s.cam, VIEW[step]);
    const make = async () => { const { Ring3D } = await import("@/lib/ring3d"); await document.fonts?.ready; if (s.off) return; s.live = Ring3D.create(c); if (!s.live) return setFlat(true); s.live.set(now.current); setReady(true); s.wake(); };
    const lost = (e: Event) => e.preventDefault(), back = () => void make(); void make().catch(() => setFlat(true));
    c.addEventListener("webglcontextlost", lost); c.addEventListener("webglcontextrestored", back); document.addEventListener("visibilitychange", s.wake); const o = new ResizeObserver(s.wake); o.observe(c);
    return () => { s.stop(); o.disconnect(); c.removeEventListener("webglcontextlost", lost); c.removeEventListener("webglcontextrestored", back); document.removeEventListener("visibilitychange", s.wake); };
  }, []); // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => { const s = stage.current; if (s?.live) { s.live.set(r); s.wake(); } }, [code, ready]); // eslint-disable-line react-hooks/exhaustive-deps
  // The design lives in the address, so it can be shared or reloaded. The price always comes from the shop.
  useEffect(() => { let on = true; const t = setTimeout(() => { history.replaceState(history.state, "", ringLink(code)); quote(now.current).then((q) => { if (on) { setSum(q); setErr(""); } }, (e: Error) => on && setErr(e.message)); }, 160); return () => { on = false; clearTimeout(t); }; }, [code]);
  const bare = ringCode({ ...r, text: "" });
  // The small pictures on the buttons are the customer's own ring in each setting.
  useEffect(() => { if (step || !ready) return; let on = true; const keys = (["style", "band"] as const).flatMap((k) => LIST[k].map((v) => [k, v] as const)), t = setTimeout(() => stills(keys.map(([k, v]) => ({ ...now.current, [k]: v, text: "" })), { yaw: 0.42, pitch: 0.72, zoom: 0.98 }, 150).then((l) => on && setPics(Object.fromEntries(keys.map(([k, v], i) => [k + v, l[i]])))), 160); return () => { on = false; clearTimeout(t); }; }, [bare, step, ready]);
  const view = (v: View, idle: boolean) => { const s = stage.current; if (!s) return; const to = { ...v }; to.yaw += Math.round((s.cam.yaw - v.yaw) / (2 * Math.PI)) * 2 * Math.PI; s.to = to; s.idle = idle; s.wake(); };
  const go = (i: number) => { setStep(i); setLook(""); view(VIEW[i], i !== 3); if (innerWidth <= 1100 || panel.current!.getBoundingClientRect().top < 0) scrollTo({ top: 0, behavior: calm() ? "auto" : "smooth" }); };
  const tilt = (p: number) => Math.min(1.45, Math.max(-0.15, p));
  const buy = async (el: HTMLElement) => { setBusy(true); if (await addRing(code)) openCart(el, "Your ring is in the cart"); setBusy(false); };
  const Picks = ({ k }: { k: "style" | "band" }) => <div className="x-bp">{LIST[k].map((x) => <button key={x} {...press(r[k] === x)} onClick={() => set({ [k]: x })}><i>{pics[k + x] && <img src={pics[k + x]} alt="" />}</i><b>{nm(x)}</b><small>{SAY[x]}</small></button>)}</div>;
  const Ops = ({ k }: { k: "from" | "q" | "k" | "size" }) => <div className={`x-ops${k === "size" ? "" : " x-wd"}`}>{LIST[k].map((x) => <button key={x} {...press(r[k] === x)} onClick={() => set({ [k]: x })}>{x}{SAY[x] && <small>{SAY[x]}</small>}</button>)}</div>;
  const words = r.band === "Twist" ? "" : r.text;
  return <Styled s="jewel"><div className="x-bw">
    <div className="x-bv"><canvas ref={canvas} role="img" aria-label="Your ring. Drag or use the arrow keys to turn it." tabIndex={0} hidden={flat}
      onPointerDown={(e) => { const s = stage.current!; drag.current = { x: e.clientX, y: e.clientY, yaw: s.cam.yaw, pitch: s.cam.pitch }; e.currentTarget.setPointerCapture(e.pointerId); s.to = null; s.idle = false; setLook(""); setHint(false); }}
      onPointerMove={(e) => { const d = drag.current, s = stage.current; if (!d || !s) return; s.cam.yaw = d.yaw - (e.clientX - d.x) * 0.009; if (e.pointerType !== "touch") s.cam.pitch = tilt(d.pitch + (e.clientY - d.y) * 0.007); s.wake(); }} onPointerUp={() => { drag.current = null; }} onPointerCancel={() => { drag.current = null; }}
      onKeyDown={(e) => { const m = ({ ArrowLeft: [-0.15, 0], ArrowRight: [0.15, 0], ArrowUp: [0, 0.12], ArrowDown: [0, -0.12] } as Record<string, number[]>)[e.key], s = stage.current; if (!m || !s) return; e.preventDefault(); s.idle = false; s.to = { ...s.cam, yaw: s.cam.yaw + m[0], pitch: tilt(s.cam.pitch + m[1]) }; s.wake(); }} />
      {flat ? <p className="x-none">Your browser cannot show the live ring. You can still choose every detail and see the price.</p> : <><p className={`x-bh${hint ? "" : " x-off"}`}>Drag to turn</p><button type="button" className="x-btn x-bo" onClick={() => setWorn(true)}>Try it on your hand</button><div className="x-bk" role="group" aria-label="View">{Object.keys(LOOK).map((x) => <button key={x} {...press(look === x)} onClick={() => { setLook(x); view(LOOK[x], false); }}>{x}</button>)}</div></>}</div>
    <div className="x-bn" ref={panel}><h1>Build Your Ring</h1>{!flat && <button type="button" className="x-btn x-ol x-bo2" onClick={() => setWorn(true)}>Try it on your hand</button>}<nav className="x-bst" aria-label="Steps">{STEPS.map((x, i) => <button key={x} type="button" aria-current={i === step ? "step" : undefined} className={i < step ? "x-dn" : undefined} onClick={() => go(i)}>{x}</button>)}</nav>
      <div>{step === 0 && <><Box t="Style">{Picks({ k: "style" })}</Box><Box t="Band">{Picks({ k: "band" })}</Box></>}
        {step === 1 && <><Box t="Shape"><div className="x-bs">{LIST.shape.map((x) => <button key={x} {...press(r.shape === x)} onClick={() => set({ shape: x })}><Cut k={x} />{x}</button>)}</div><p className="x-tax" style={{ marginTop: 10 }}>{SAY[r.shape]}</p></Box>
          <Box t="Carat" r={<output className="x-bco">{r.ct.toFixed(2)} ct</output>}><input className="x-bc" type="range" min={0.3} max={3} step={0.05} value={r.ct} aria-label="Carat weight" style={{ "--p": `${((r.ct - 0.3) / 2.7) * 100}%` } as React.CSSProperties} onChange={(e) => set({ ct: +e.target.value })} /><div className="x-bl"><span>0.30</span><span className="x-bmm">{mm(r)}</span><span>3.00</span></div></Box>
          <Box t="Where it comes from">{Ops({ k: "from" })}</Box><Box t="Quality">{Ops({ k: "q" })}</Box></>}
        {step === 2 && <><Box t="Colour"><div className="x-bg">{LIST.col.map((x) => <button key={x} {...press(r.col === x)} onClick={() => set({ col: x })}><i className={`x-g${x[0]}`} />{x} gold</button>)}</div></Box><Box t="Purity">{Ops({ k: "k" })}</Box></>}
        {step === 3 && <><Box t="Ring size" r={<>{((40 + +r.size) / Math.PI).toFixed(1)} mm inside <FindSize sizes={[...LIST.size]} pick={(x) => set({ size: x as Ring["size"] })} /></>}>{Ops({ k: "size" })}</Box>
          <Box t="Engraving inside the band">{r.band === "Twist" ? <p className="x-tax">A twist band has no flat inside to engrave. Choose a plain or pavé band to add words.</p> : <><input className="x-bt" maxLength={LONGEST} placeholder="A name, a date, a word" aria-label="Engraving" value={r.text} onChange={(e) => { set({ text: e.target.value.replace(/[~<>]/g, "-") }); const s = stage.current; if (s && !s.to && Math.abs(s.cam.pitch - VIEW[3].pitch) > 0.05) view(VIEW[3], false); }} /><p className="x-tax" style={{ marginTop: 8 }}>Up to {LONGEST} letters. Free.</p></>}</Box>
          <Box t="Your ring"><dl className="x-bd">{([["Setting", `${r.style}, ${nm(r.band).toLowerCase()} band`], ["Diamond", `${r.ct.toFixed(2)} ct ${r.shape.toLowerCase()} cut, ${r.from.toLowerCase()}, ${r.q}`], sum && sum.small > 0.02 && ["Small diamonds", `About ${sum.small.toFixed(2)} ct`], ["Gold", `${r.k} ${r.col.toLowerCase()}${sum ? `, about ${sum.grams.toFixed(1)} g` : ""}`], words && ["Engraving", `“${words}”`], sum?.days && ["Ready in", `About ${sum.days} days`]] as (string[] | false | "" | null | undefined)[]).filter((x): x is string[] => !!x).map(([a, b]) => <div key={a} style={{ display: "contents" }}><dt>{a}</dt><dd>{b}</dd></div>)}</dl></Box>
          {sum && <Box t="Where your money goes"><Split parts={["Gold", "Diamonds", "Making", "GST"].map((t, i) => [t, sum.parts[i]])} /></Box>}<PinCheck /></>}</div>
      <div className="x-bx"><button type="button" onClick={() => navigator.clipboard?.writeText(location.href).then(() => toast("Link copied"), () => toast("Copy the address from the top of your browser"))}>Copy a link to this ring</button><button type="button" onClick={() => { setR({ ...START }); go(0); }}>Start again</button></div>
      <div className="x-bf"><div><b>{sum?.title ?? "Your ring"}</b><small>{err || (sum ? sum.text : "Working out the price…")}</small></div><div className="x-bq"><output>{sum ? rs(sum.price) : ""}</output><button className="x-btn" type="button" disabled={busy || (step === 3 && (!sum || !!err))} onClick={(e) => (step < 3 ? go(step + 1) : buy(e.currentTarget))}>{step < 3 ? `Next: ${STEPS[step + 1].toLowerCase()}` : busy ? "Adding…" : "Add to cart"}</button></div></div>
    </div></div>{worn && <RingTry ring={r} set={set} close={() => setWorn(false)} />}</Styled>;
}
