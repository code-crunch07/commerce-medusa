"use client";
import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import { ringSize } from "@/lib/jewellery-guides";
import { Icon } from "./ui";

/* Finds an Indian ring size on the screen. The customer first matches a bank card or a coin, so that a millimetre on this screen is a real millimetre. */
const THINGS = { card: ["Bank card", 53.98], coin: ["₹10 coin", 27] } as const, WAYS = [["ring", "With a ring"], ["strip", "With a paper strip"], ["type", "With a ruler"]] as const, LOW = 4, HIGH = 32;
type Thing = keyof typeof THINGS;
const screenKey = () => `ring-screen-${screen.width}x${screen.height}-${devicePixelRatio}`;
const around = (size: number) => size + 40;

/** A slider with buttons for one step less and one step more. */
const Slide = ({ label, value, min, max, step, set, say }: { label: string; value: number; min: number; max: number; step: number; set: (n: number) => void; say?: string }) => {
  const go = (n: number) => set(Math.min(max, Math.max(min, value + n * step)));
  return <div className="szr-s"><button type="button" aria-label="Smaller" onClick={() => go(-1)}>−</button><input type="range" aria-label={label} aria-valuetext={say} min={min} max={max} step={step} value={value} onChange={(e) => set(+e.target.value)} /><button type="button" aria-label="Larger" onClick={() => go(1)}>+</button></div>;
};
type Props = { /** The sizes this ring comes in, and what to do with the chosen one. */ sizes?: string[]; pick?: (size: string) => void };
export function RingSizer({ sizes, pick }: Props) {
  const [way, setWay] = useState<(typeof WAYS)[number][0]>("ring"), [scale, setScale] = useState(5), [set, setSet] = useState(false), [thing, setThing] = useState<Thing>("card"), [size, setSize] = useState(14), [by, setBy] = useState("ring"), [typed, setTyped] = useState("");
  useEffect(() => { let n = 0; try { n = Number(localStorage.getItem(screenKey())); } catch { /* private mode */ } if (n > 2 && n < 12) { setScale(n); setSet(true); } else setScale(matchMedia("(pointer:coarse)").matches ? 6 : 3.8); }, []);
  const keep = () => { try { localStorage.setItem(screenKey(), String(scale)); } catch { /* private mode */ } setSet(true); };
  const mm = parseFloat(typed.replace(",", ".")), read = ringSize(by === "ring" ? mm * Math.PI : mm), ok = read >= 1 && read <= 36, found = way === "type" ? (ok ? read : null) : set ? size : null;
  const offered = sizes?.map(Number).filter((n) => n > 0).sort((a, b) => a - b), fits = found === null ? undefined : offered?.find((n) => n >= found), [name, wide] = THINGS[thing];
  return <div className="szr">
    <div className="szr-t" role="group" aria-label="How do you want to measure?">{WAYS.map(([k, t]) => <button key={k} type="button" aria-pressed={way === k} onClick={() => setWay(k)}>{t}</button>)}</div>
    {way === "type" ? <div className="szr-b"><div className="szr-t szr-u" role="group" aria-label="What did you measure?">{[["ring", "Inside of a ring"], ["finger", "Around my finger"]].map(([k, t]) => <button key={k} type="button" aria-pressed={by === k} onClick={() => { setBy(k); setTyped(""); }}>{t}</button>)}</div>
      <label>{by === "ring" ? "Straight across the inside, in mm" : "Length of the paper strip, in mm"}<input inputMode="decimal" autoComplete="off" maxLength={5} placeholder={by === "ring" ? "16.6" : "52"} value={typed} onChange={(e) => setTyped(e.target.value.replace(/[^\d.,]/g, ""))} /></label>{mm > 0 && !ok && <p role="alert">{`That does not look like a ${by === "ring" ? "ring" : "finger"}. Check that you measured in millimetres.`}</p>}</div>
    : !set ? <div className="szr-b"><p><b>First, set up your screen.</b> Lay a {thing === "card" ? "bank card upright" : "₹10 coin"} on the shape below. Move the slider until both are equally wide. {thing === "card" && "Turn the card face down. Nothing is scanned or saved from it."}</p>
      <div className={`szr-v szr-${thing}`}><i style={{ width: wide * scale, height: thing === "card" ? 85.6 * scale : wide * scale }} /></div>
      <Slide label={`Width of the ${name.toLowerCase()} on your screen`} value={scale} min={3} max={9} step={0.02} set={setScale} />
      <div className="szr-r"><button type="button" className="szr-l" onClick={() => setThing(thing === "card" ? "coin" : "card")}>Use a {thing === "card" ? "₹10 coin" : "bank card"} instead</button><button type="button" className="szr-m" onClick={keep}>They match</button></div></div>
    : <div className="szr-b"><p>{way === "ring" ? "Lay a ring that fits you on the circle. Move the slider until the circle just fills the inside of the ring." : "Wrap a thin strip of paper around your finger and mark where it meets. Lay it on the bar, with one end at the top. Move the slider until the bar ends at your mark."}</p>
      <div className={`szr-v szr-${way}`}><i style={way === "ring" ? { width: (around(size) / Math.PI) * scale, height: (around(size) / Math.PI) * scale } : { height: around(size) * scale }} /></div>
      <Slide label="Ring size" say={`Size ${size}`} value={size} min={LOW} max={HIGH} step={1} set={setSize} />
      <button type="button" className="szr-l" onClick={() => setSet(false)}>Set up the screen again</button></div>}
    <div className="szr-f" role="status">{found === null ? <p>{way === "type" ? "Type your measurement to see your size." : "Your size shows here when the screen is set up."}</p> : <><p><b>Size {found}</b><span>{(around(found) / Math.PI).toFixed(1)} mm inside. Between two sizes, take the larger one.</span></p>
      {pick && offered ? fits === undefined ? <p>This ring goes up to size {offered.at(-1)}. Message us and we will check what we can do.</p> : <>{fits !== found && <p>This ring does not come in {found}. The next size up is {fits}.</p>}<button type="button" className="szr-m" onClick={() => pick(String(fits))}>Choose size {fits}</button></> : <Link className="szr-l" href="/categories/rings">See rings</Link>}</>}</div>
  </div>;
}
/** "Find my size" next to the ring sizes: opens the finder over the page and picks the size. */
export function FindSize({ sizes, pick }: Required<Props>) {
  const box = useRef<HTMLDialogElement>(null), [open, setOpen] = useState(false);
  return <><button type="button" className="x-lk" onClick={() => { setOpen(true); box.current?.showModal(); }}>Find my size</button>
    <dialog className="szr-d" ref={box} aria-label="Find your ring size" onClose={() => setOpen(false)} onClick={(e) => { if (e.target === e.currentTarget) box.current?.close(); }}>{open && <div className="szr-i"><div className="szr-h"><h2>Find Your Ring Size</h2><button type="button" aria-label="Close" onClick={() => box.current?.close()}><Icon n="x" /></button></div><RingSizer sizes={sizes} pick={(x) => { pick(x); box.current?.close(); }} /></div>}</dialog></>;
}
