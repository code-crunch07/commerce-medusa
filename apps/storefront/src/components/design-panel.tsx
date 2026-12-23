"use client";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useContext, useEffect, useRef, useState } from "react";
import { arrange, encode, homeCode, PARAM, PARTS, type DemoShop, type Design, type Key } from "@/lib/design";
import { Base, readable, setDesign, useDesign } from "@/lib/use-design";
import { ShopLinks } from "./demo-bar";
import { useShop } from "./shop";
import { Icon } from "./ui";

const SETS: [Design["set"], string, string[]][] = [
  ["shop", "Shop colours", []], ["forest", "Forest and brass", ["#1F4D3A", "#C9A227", "#E8EFEA"]], ["charcoal", "Charcoal and amber", ["#2B2F36", "#F2A93B", "#EEEFF1"]], ["teal", "Teal and sand", ["#0E5A63", "#E3B96B", "#E6F0F0"]],
  ["rose", "Wine and blush", ["#7A1F3D", "#EBB8A6", "#F8EDEC"]], ["plum", "Plum and gold", ["#47295E", "#D9B45B", "#F1ECF5"]], ["black", "Black and white", ["#17171A", "#D6D6DA", "#F2F2F3"]],
];
type Pick = { k: Key; t: string; o: [string, string][] };
/** A complete design of its own. The choices that only change the classic one are hidden while it is used. */
const STYLE: Pick = { k: "style", t: "Shop design", o: [["classic", "Classic"], ["jewel", "Jewellery"], ["fashion", "Fashion"]] };
const LOOK: Pick[] = [
  { k: "font", t: "Heading font", o: [["clean", "Clean"], ["elegant", "Elegant"], ["friendly", "Friendly"], ["bold", "Bold"]] },
  { k: "body", t: "Text font", o: [["archivo", "Archivo"], ["poppins", "Poppins"], ["dm", "DM Sans"], ["jakarta", "Jakarta"], ["lora", "Lora"]] },
  { k: "edge", t: "Corners", o: [["square", "Square"], ["round", "Rounded"]] },
  { k: "mode", t: "Background", o: [["light", "Light"], ["dark", "Dark"]] },
  { k: "width", t: "Page width", o: [["wide", "Wide"], ["boxed", "Boxed"]] },
  { k: "motion", t: "Animations", o: [["on", "On"], ["off", "Off"]] },
];
const HEAD: Pick[] = [
  { k: "head", t: "Header style", o: [["classic", "Classic"], ["centre", "Logo in the middle"], ["colour", "Brand colour"], ["slim", "One row"], ["tint", "Soft colour"], ["float", "Floating box"], ["fine", "Fine line"]] },
  { k: "menu", t: "Menu bar style", o: [["classic", "Classic"], ["centre", "Centred"], ["colour", "Brand colour"], ["buttons", "Buttons"]] },
  { k: "drop", t: "Drop-down menu style", o: [["photos", "Small photos"], ["list", "Names only"], ["tiles", "Large photos"]] },
  { k: "nav", t: "Menu bar", o: [["on", "Shown"], ["off", "Menu button only"]] },
  { k: "mega", t: "Large drop-down menus", o: [["on", "On"], ["off", "Off"]] },
  { k: "search", t: "Search box", o: [["bar", "Beside the logo"], ["full", "Full width"]] },
];
const HOME: Pick[] = [
  { k: "slide", t: "Slider style", o: [["classic", "Classic"], ["centre", "Centred"], ["half", "Half photo"], ["colour", "Brand colour"], ["boxed", "Boxed"], ["flip", "Photo first"], ["panel", "Words in a box"], ["full", "Full screen"], ["slim", "Slim"]] },
  { k: "move", t: "How slides change", o: [["fade", "Fade"], ["slide", "Slide across"], ["zoom", "Zoom"]] },
  { k: "dots", t: "Dots below the slides", o: [["off", "Hidden"], ["on", "Shown"]] },
];
const FOOT: Pick[] = [
  { k: "foot", t: "Footer style", o: [["classic", "Classic"], ["dark", "Dark"], ["centre", "Centred"], ["news", "Newsletter first"], ["short", "Short"], ["light", "White"], ["split", "Two parts"], ["boxed", "Boxed"], ["name", "Large shop name"]] },
];
const LIST: Pick[] = [
  { k: "card", t: "Product card style", o: [["classic", "Classic"], ["framed", "Framed"], ["simple", "Simple"], ["centre", "Centred"], ["raised", "Raised panel"], ["tall", "Tall photo"], ["soft", "Soft colour"], ["side", "Photo beside"], ["over", "Name on photo"]] },
  { k: "view", t: "Show products as", o: [["grid", "Grid"], ["list", "List"]] },
  { k: "row", t: "Products per row on computers", o: [["auto", "Automatic"], ["3", "3"], ["4", "4"], ["5", "5"]] },
  { k: "phone", t: "Products per row on phones", o: [["2", "2"], ["1", "1"]] },
  { k: "filters", t: "Filters", o: [["left", "On the left"], ["top", "On top"]] },
  { k: "count", t: "Product counts in filters", o: [["on", "Shown"], ["off", "Hidden"]] },
  { k: "more", t: "Loading more products", o: [["button", "Show more button"], ["scroll", "While scrolling"]] },
];
const PRODUCT: Pick[] = [
  { k: "page", t: "Page layout", o: [["classic", "Classic"], ["flip", "Details first"], ["gallery", "All photos shown"], ["buybox", "Separate buy box"], ["centre", "Large photo on top"], ["boxed", "Details in a box"]] },
  { k: "info", t: "Description and details", o: [["side", "Side by side"], ["one", "One column"], ["cards", "In boxes"]] },
  { k: "cols", t: "Photo and details", o: [["photo", "Larger photo"], ["even", "Equal halves"]] },
  { k: "photo", t: "Photo shape", o: [["square", "Square"], ["tall", "Tall"]] },
  { k: "thumbs", t: "Small photos", o: [["left", "On the left"], ["below", "Below"]] },
  { k: "key", t: "Key features by the price", o: [["on", "Shown"], ["off", "Hidden"]] },
  { k: "rel", t: "Related products", o: [["grid", "Grid"], ["row", "Sliding row"]] },
];
const ALL: [string, Pick[]][] = [["Look", LOOK], ["Header", HEAD], ["Home", HOME], ["Products", LIST], ["Product page", PRODUCT], ["Footer", FOOT]], OWN: [string, Pick[]][] = [
  ["Look", [
    { k: "xfont", t: "Heading font", o: [["own", "Design font"], ["elegant", "Elegant"], ["serif", "Book"], ["clean", "Clean"], ["friendly", "Friendly"], ["bold", "Bold"]] },
    { k: "xbody", t: "Text font", o: [["own", "Design font"], ["poppins", "Poppins"], ["dm", "DM Sans"], ["jakarta", "Jakarta"], ["lora", "Lora"]] },
  ]],
  ["Header", [{ k: "xhead", t: "Header and menu", o: [["own", "Logo in the middle"], ["left", "Logo on the left"], ["two", "Menu below the logo"], ["colour", "Dark bar"]] }]],
  ["Home", [{ k: "xslide", t: "Main slider", o: [["own", "Full photo"], ["split", "Half photo"], ["card", "Words in a box"]] }]],
  ["Products", [
    { k: "xcard", t: "Product card style", o: [["own", "Simple"], ["frame", "Framed"], ["centre", "Centred"], ["over", "Name on photo"]] },
    { k: "xrow", t: "Products per row on computers", o: [["3", "3"], ["4", "4"], ["5", "5"]] },
  ]],
  ["Product page", [{ k: "xpage", t: "Page layout", o: [["own", "Photos first"], ["flip", "Details first"], ["centre", "Large photo on top"]] }]],
  ["Footer", [{ k: "xfoot", t: "Footer style", o: [["own", "Dark"], ["light", "Light"], ["centre", "Centred"]] }]],
];
/** Colours made for the Jewellery and Fashion designs. */
const OWN_SETS: [Design["xset"], string, string[]][] = [["own", "Design colours", []], ["black", "Black and stone", ["#141414", "#3D3D3D", "#D8D4CC"]], ["emerald", "Emerald", ["#0C2A20", "#17603F", "#E6CF95"]], ["navy", "Navy", ["#0F1C3A", "#27458F", "#ECD9AE"]], ["plum", "Plum", ["#2A1436", "#6B2C86", "#F0CFC2"]], ["clay", "Clay", ["#3A1D12", "#A8431C", "#F5CF9E"]]];
const OWN_COLOURS: Record<string, string[]> = { jewel: ["#2B0A06", "#8C1A0C", "#F3D9AB"], fashion: ["#17181C", "#D6246E", "#F1F2F4"] };
const OWN_FONTS: Record<string, string> = { serif: "lora", clean: "figtree" };

/** Shown as separate boxes, since their names are longer. */
const STYLES: Key[] = ["style", "head", "menu", "drop", "slide", "card", "foot", "body", "page", "info", "xfont", "xbody", "xhead", "xslide", "xcard", "xpage", "xfoot"];

type Section = { key: string; name: string; visible: boolean };
/** Show, hide and reorder the homepage sections. */
function Sections({ list, onChange }: { list: Section[]; onChange: (l: Section[]) => void }) {
  const [said, setSaid] = useState("");
  const move = (i: number, by: number) => {
    const l = [...list], [x] = l.splice(i, 1); l.splice(i + by, 0, x); onChange(l); setSaid(`${x.name} is now ${i + by + 1} of ${l.length}`);
    // Keep the keyboard on the section that moved, on the other arrow when it has reached the end.
    requestAnimationFrame(() => { const b = [...document.querySelectorAll<HTMLButtonElement>(`#dps-${x.key} button`)]; (by < 0 ? (b[0].disabled ? b[1] : b[0]) : (b[1].disabled ? b[0] : b[1])).focus(); });
  };
  return <fieldset><legend>Sections below the slider</legend><ul className="dpl">{list.map((s, i) => <li key={s.key} id={`dps-${s.key}`}>
    <label><input type="checkbox" checked={s.visible} onChange={() => onChange(list.map((x) => (x.key === s.key ? { ...x, visible: !x.visible } : x)))} /><span>{s.name}</span></label>
    <button className="u" aria-label={`Move ${s.name} up`} disabled={!i} onClick={() => move(i, -1)}><Icon n="down" /></button><button aria-label={`Move ${s.name} down`} disabled={i === list.length - 1} onClick={() => move(i, 1)}><Icon n="down" /></button>
  </li>)}</ul><span className="vh" role="status">{said}</span></fieldset>;
}

/** Show or hide the homepage parts of the Jewellery and Fashion designs. Hidden parts of the other design are kept. */
function Parts({ list, off, onChange }: { list: [string, string][]; off: string; onChange: (off: string) => void }) {
  const gone = off ? off.split(".") : [];
  return <fieldset><legend>Homepage sections</legend><ul className="dpl">{list.map(([k, t]) => <li key={k}><label><input type="checkbox" checked={!gone.includes(k)} onChange={() => onChange((gone.includes(k) ? gone.filter((x) => x !== k) : [...gone, k]).join("."))} /><span>{t}</span></label></li>)}</ul></fieldset>;
}

/** Lets a client try designs on the demo website. The page stays in view and changes as they choose. */
export function DesignPanel({ sample, sections, shops }: { sample: string; sections: Section[]; shops: DemoShop[] }) {
  const d = useDesign(), base = useContext(Base), { toast } = useShop(), path = usePathname(), [open, setOpen] = useState(false), [at, setTab] = useState(0), own = d.style !== "classic", TABS = own ? OWN : ALL, tab = at, btn = useRef<HTMLButtonElement>(null), box = useRef<HTMLDivElement>(null);
  const close = () => { setOpen(false); requestAnimationFrame(() => btn.current?.focus()); };
  useEffect(() => { if (open) box.current?.querySelector<HTMLElement>("[aria-selected=true]")?.focus(); }, [open]);
  const paint = own ? "xset" : "set", set = (c: Partial<Design>) => setDesign({ ...d, ...c }, base), changed = encode(d) !== encode(base);
  const copy = async () => {
    const link = `${location.origin}${path}?${PARAM}=${encode(d)}`;
    try { await navigator.clipboard.writeText(link); toast("Design link copied"); } catch { prompt("Copy this link", link); }
  };
  // The header and the footer are out of view after scrolling, so go there when their choices open.
  const show = (n: number) => { setTab(n); if (n === 1) scrollTo({ top: 0 }); if (n === 5) scrollTo({ top: document.documentElement.scrollHeight }); };
  const pick = (k: Key, v: string) => { set({ [k]: v }); if (k === "foot" || k === "xfoot") requestAnimationFrame(() => scrollTo({ top: document.documentElement.scrollHeight })); };
  const lost = tab === 2 && path !== "/" ? ["/", "Open the homepage to see these"] : tab === 3 && !/^\/(products|categories\/.+|search|deals|new)$/.test(path) ? ["/products", "Open the product list to see these"] : tab === 4 && !/^\/products\/.+/.test(path) ? [sample, "Open a product to see these"] : null;
  const move = (e: React.KeyboardEvent) => { const s = e.key === "ArrowRight" ? 1 : e.key === "ArrowLeft" ? -1 : 0; if (!s) return; e.preventDefault(); const n = (tab + s + TABS.length) % TABS.length; show(n); document.getElementById(`dpt${n}`)?.focus(); };
  const group = ({ k, t, o }: Pick) => <fieldset key={k}><legend>{t}</legend><div className={STYLES.includes(k) ? "dps" : "dpg"}>{o.map(([v, l]) => <label key={v}><input type="radio" name={`d-${k}`} checked={d[k] === v} onChange={() => pick(k, v)} /><span className={k === "font" || k === "body" ? `f-${v}` : (k === "xfont" || k === "xbody") && v !== "own" ? `f-${OWN_FONTS[v] ?? v}` : undefined}>{l}</span></label>)}</div></fieldset>;
  if (!open) return <button className="dpo" ref={btn} aria-label="Try designs" onClick={() => setOpen(true)}><Icon n="tune" /><span>Try designs</span></button>;
  return <div className="dp" ref={box} role="dialog" aria-label="Try designs" onKeyDown={(e) => { if (e.key === "Escape") close(); }}>
    <div className="dph"><div><b>Try Designs</b><span>Only you see these changes</span></div><button className="x" aria-label="Close designs" onClick={close}><Icon n="x" /></button></div>
    <div className="dpt" role="tablist" aria-label="What to change" onKeyDown={move}>{TABS.map(([t], i) => <button key={t} id={`dpt${i}`} role="tab" aria-selected={tab === i} aria-controls="dpp" tabIndex={tab === i ? 0 : -1} onClick={() => show(i)}>{t}</button>)}</div>
    <div className="dpb" id="dpp" role="tabpanel" aria-labelledby={`dpt${tab}`}>
      {lost && <Link className="lk" href={lost[0]}>{lost[1]}</Link>}
      {tab === 0 && shops.length > 0 && <fieldset><legend>Demo shop</legend><ShopLinks shops={shops} /></fieldset>}
      {tab === 0 && group(STYLE)}
      {tab === 0 && <fieldset><legend>Colours</legend><div className="dps">
        {(own ? OWN_SETS.map(([v, t, c]) => [v, t, c.length ? c : OWN_COLOURS[d.style]] as const) : SETS).map(([v, t, c]) => <label key={v}><input type="radio" name="d-set" checked={d[paint] === v} onChange={() => set({ [paint]: v })} /><span><i>{c.length ? c.map((x) => <u key={x} style={{ background: x }} />) : <><u className="s1" /><u className="s2" /><u className="s3" /></>}</i>{t}</span></label>)}
        <label className="dpc"><input type="color" aria-label="Your brand colour" value={d.brand.toLowerCase()} onChange={(e) => set({ [paint]: "brand", brand: readable(e.target.value) })} /><span data-on={d[paint] === "brand" || undefined}>Your brand colour</span></label>
      </div></fieldset>}
      {tab === 2 && TABS[2][1].map(group)}
      {tab === 2 && d.style !== "classic" && <Parts list={PARTS[d.style]} off={d.off} onChange={(off) => set({ off })} />}
      {tab === 2 && !own && <Sections list={arrange(sections, d.home)} onChange={(l) => { const c = homeCode(l); set({ home: c === homeCode(sections) ? "" : c }); }} />}
      {tab !== 2 && TABS[tab][1].map(group)}
    </div>
    <div className="dpf"><button className="btn o" disabled={!changed} onClick={() => setDesign(null, base)}>Reset</button><button className="btn p" disabled={!changed} onClick={copy}>Copy this design</button></div>
  </div>;
}
