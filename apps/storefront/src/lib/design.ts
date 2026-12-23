/** Design choices. The shop's own design is saved under Design in the admin. On the demo website a visitor can also try others, kept in their own browser or carried in a "Copy this design" link.
 * The admin has the same list in apps/backend/src/lib/design-options.ts: change both together. */
export const OPTIONS = {
  style: ["classic", "jewel", "fashion"],
  set: ["shop", "forest", "charcoal", "teal", "rose", "plum", "black", "brand"],
  font: ["clean", "elegant", "friendly", "bold"],
  body: ["archivo", "poppins", "dm", "jakarta", "lora"],
  edge: ["square", "round"],
  mode: ["light", "dark"],
  width: ["wide", "boxed"],
  motion: ["on", "off"],
  head: ["classic", "centre", "colour", "slim", "tint", "float", "fine"],
  menu: ["classic", "centre", "colour", "buttons"],
  drop: ["photos", "list", "tiles"],
  slide: ["classic", "centre", "half", "colour", "boxed", "flip", "panel", "full", "slim"],
  move: ["fade", "slide", "zoom"],
  dots: ["off", "on"],
  card: ["classic", "framed", "simple", "centre", "raised", "tall", "soft", "side", "over"],
  foot: ["classic", "dark", "centre", "news", "short", "light", "split", "boxed", "name"],
  mega: ["on", "off"],
  nav: ["on", "off"],
  search: ["bar", "full"],
  view: ["grid", "list"],
  row: ["auto", "3", "4", "5"],
  phone: ["2", "1"],
  filters: ["left", "top"],
  count: ["on", "off"],
  more: ["button", "scroll"],
  page: ["classic", "flip", "gallery", "buybox", "centre", "boxed"],
  info: ["side", "one", "cards"],
  cols: ["photo", "even"],
  thumbs: ["left", "below"],
  photo: ["square", "tall"],
  key: ["on", "off"],
  rel: ["grid", "row"],
  // These belong to the Jewellery and Fashion designs. The ones above belong to the classic design.
  xset: ["own", "black", "emerald", "navy", "plum", "clay", "brand"],
  xfont: ["own", "elegant", "serif", "clean", "friendly", "bold"],
  xbody: ["own", "poppins", "dm", "jakarta", "lora"],
  xhead: ["own", "left", "two", "colour"],
  xslide: ["own", "split", "card"],
  xcard: ["own", "frame", "centre", "over"],
  xrow: ["4", "3", "5"],
  xpage: ["own", "flip", "centre"],
  xfoot: ["own", "light", "centre"],
} as const;
export type Key = keyof typeof OPTIONS;
export type Design = { [K in Key]: (typeof OPTIONS)[K][number] } & { brand: string; home: string; /** Hidden homepage parts of the Jewellery and Fashion designs: "budget.gifts". */ off: string };
export const DEFAULTS = { ...Object.fromEntries(Object.entries(OPTIONS).map(([k, v]) => [k, v[0]])), brand: "#0B2674", home: "", off: "" } as Design;
export const STORE = "etzin_design", EVENT = "etzin-design", PARAM = "design", CARRY = "look";
export const isDemo = () => process.env.DEMO_MODE === "true";

/** The homepage parts of the Jewellery and Fashion designs, from top to bottom. */
export const PARTS: Record<"jewel" | "fashion", [string, string][]> = {
  jewel: [["wear", "Categories"], ["build", "Ring builder"], ["set", "Put a set together"], ["loved", "Most loved"], ["moment", "What is the occasion?"], ["mangal", "Mangalsutra"], ["budget", "Shop by budget"], ["shape", "Diamond shapes"], ["extra", "Your banners and product rows"], ["call", "Not sure? Ask us"]],
  fashion: [["types", "Kinds of clothes"], ["fresh", "Just landed"], ["looks", "One look, one tap"], ["dyes", "Shop by colour"], ["who", "Women and men"], ["cloth", "What it is made of"], ["extra", "Your banners and product rows"], ["street", "Out on the street"]],
};
export const OFF = /^[a-z]+(\.[a-z]+){0,19}$/;
const branded = (k: string) => k === "set" || k === "xset";
/** A homepage order is written as section keys from top to bottom, with a 0 before the hidden ones: "trust.0categories.popular". */
export const HOME = /^0?[a-z]+\d*(\.0?[a-z]+\d*){0,39}$/;
/** Puts sections in that order. Ones it does not mention keep their place at the end and stay as they are. */
export function arrange<T extends { key: string; visible: boolean }>(list: T[], home: string): T[] {
  const out: T[] = [];
  for (const t of home ? home.split(".") : []) { const off = t[0] === "0", x = list.find((s) => s.key === (off ? t.slice(1) : t)); if (x && !out.some((o) => o.key === x.key)) out.push({ ...x, visible: !off }); }
  return [...out, ...list.filter((x) => !out.some((o) => o.key === x.key))];
}
export const homeCode = (list: { key: string; visible: boolean }[]) => list.map((x) => (x.visible ? "" : "0") + x.key).join(".");

/** Only what differs from the start: "font.elegant-row.4". */
export const encode = (d: Design) => [...(Object.keys(OPTIONS) as Key[]).filter((k) => d[k] !== DEFAULTS[k]).map((k) => `${k}.${branded(k) && d[k] === "brand" ? `brand.${d.brand.slice(1)}` : d[k]}`), ...(d.home ? [`home.${d.home}`] : []), ...(d.off ? [`off.${d.off}`] : [])].join("-");

/** What a visitor changed on this demo, to take along to another demo shop. The other shop keeps its own design for the rest. */
export const changes = (d: Design, base: Design) => (Object.keys(OPTIONS) as Key[]).filter((k) => d[k] !== base[k] || (branded(k) && d[k] === "brand" && d.brand !== base.brand)).map((k) => `${k}.${d[k]}${branded(k) && d[k] === "brand" ? `.${d.brand.slice(1)}` : ""}`).join("-");
export type DemoShop = { name: string; url: string; here: boolean };
/** The other demo shops, from DEMO_SHOPS: "Electronics=https://demo.webrik.in,Jewellery=https://jewels.webrik.in". Empty unless there are at least two. */
export function demoShops(): DemoShop[] {
  if (!isDemo()) return [];
  const at = (u: string) => { try { const x = new URL(u); return /^https?:$/.test(x.protocol) ? x.origin : ""; } catch { return ""; } }, own = at(process.env.NEXT_PUBLIC_SITE_URL ?? "");
  const l = (process.env.DEMO_SHOPS ?? "").split(",").flatMap((x) => { const i = x.indexOf("="), name = x.slice(0, i).trim(), url = at(x.slice(i + 1).trim()); return i > 0 && name && url ? [{ name, url, here: url === own }] : []; });
  return l.length > 1 ? l : [];
}

/** Keeps the choices we know and fills in the rest from the normal design. */
export function cleanDesign(o: unknown): Design {
  const from = (o && typeof o === "object" ? o : {}) as Record<string, unknown>, d: Record<string, string> = { ...DEFAULTS };
  for (const k of Object.keys(OPTIONS) as Key[]) if ((OPTIONS[k] as readonly unknown[]).includes(from[k])) d[k] = from[k] as string;
  if (typeof from.brand === "string" && /^#[0-9A-Fa-f]{6}$/.test(from.brand)) d.brand = from.brand;
  if (typeof from.home === "string" && HOME.test(from.home)) d.home = from.home;
  if (typeof from.off === "string" && OFF.test(from.off)) d.off = from.off;
  return d as Design;
}
/** The marks for <html> that design.css reads. Normal choices need none. Each design has choices of its own, and only those of the design in use count. */
const applies = (k: string, style: string) => k === "style" || (style === "classic") !== (k[0] === "x");
export const marks = (d: Design) => Object.fromEntries((Object.keys(OPTIONS) as Key[]).filter((k) => d[k] !== DEFAULTS[k] && applies(k, d.style)).map((k) => [`data-d-${k}`, d[k] as string]));

/** For the demo website only. Runs before the page is drawn, so a chosen design never flashes. Everything from the address or storage is checked against OPTIONS. */
export const boot = (base: Design) => `(function(){var O=${JSON.stringify(OPTIONS)},D=${JSON.stringify(DEFAULTS)},B=${JSON.stringify(base)},R=document.documentElement;
function clean(o){var d=Object.assign({},D);for(var k in O)if(o&&O[k].indexOf(o[k])>=0)d[k]=o[k];if(o&&/^#[0-9A-Fa-f]{6}$/.test(o.brand))d.brand=o.brand;if(o&&typeof o.home==="string"&&${HOME}.test(o.home))d.home=o.home;if(o&&typeof o.off==="string"&&${OFF}.test(o.off))d.off=o.off;return d}
function apply(o){var d=clean(o);for(var k in O)d[k]===D[k]||k!=="style"&&(d.style==="classic")===(k[0]==="x")?R.removeAttribute("data-d-"+k):R.setAttribute("data-d-"+k,d[k]);R.style.setProperty("--brand",d.brand);window.__design=d;return d}
var o=null;
try{o=JSON.parse(localStorage.getItem("${STORE}"))}catch(e){}
try{var u=new URL(location.href),q=u.searchParams.get("${PARAM}"),l=u.searchParams.get("${CARRY}");if(q!==null||l!==null){o=q!==null?{}:Object.assign({},B);(q!==null?q:l).split("-").forEach(function(x){var p=x.split(".");o[p[0]]=p[0]==="home"||p[0]==="off"?p.slice(1).join("."):p[1];if((p[0]==="set"||p[0]==="xset")&&p[2])o.brand="#"+p[2]});u.searchParams.delete("${PARAM}");u.searchParams.delete("${CARRY}");history.replaceState(history.state,"",u.pathname+u.search+u.hash);localStorage.setItem("${STORE}",JSON.stringify(clean(o)))}}catch(e){}
apply(o||B)})()`;
