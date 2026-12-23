/** Design choices a visitor can try on the demo website. Kept in their own browser, or carried in a "Copy this design" link. Real shops never show this. */
export const OPTIONS = {
  set: ["shop", "forest", "charcoal", "teal", "rose", "plum", "black", "brand"],
  font: ["clean", "elegant", "friendly", "bold"],
  edge: ["square", "round"],
  mode: ["light", "dark"],
  width: ["wide", "boxed"],
  motion: ["on", "off"],
  mega: ["on", "off"],
  nav: ["on", "off"],
  search: ["bar", "full"],
  view: ["grid", "list"],
  row: ["auto", "3", "4", "5"],
  phone: ["2", "1"],
  filters: ["left", "top"],
  count: ["on", "off"],
  more: ["button", "scroll"],
  cols: ["photo", "even"],
  thumbs: ["left", "below"],
  photo: ["square", "tall"],
  key: ["on", "off"],
  rel: ["grid", "row"],
} as const;
export type Key = keyof typeof OPTIONS;
export type Design = { [K in Key]: (typeof OPTIONS)[K][number] } & { brand: string };
export const DEFAULTS = { ...Object.fromEntries(Object.entries(OPTIONS).map(([k, v]) => [k, v[0]])), brand: "#0B2674" } as Design;
export const STORE = "etzin_design", EVENT = "etzin-design", PARAM = "design";
export const isDemo = () => process.env.DEMO_MODE === "true";

/** Only what differs from the start: "font.elegant-row.4". */
export const encode = (d: Design) => (Object.keys(OPTIONS) as Key[]).filter((k) => d[k] !== DEFAULTS[k]).map((k) => `${k}.${k === "set" && d.set === "brand" ? `brand.${d.brand.slice(1)}` : d[k]}`).join("-");

/** Runs before the page is drawn, so a chosen design never flashes. Everything from the address or storage is checked against OPTIONS. */
export const boot = () => `(function(){var O=${JSON.stringify(OPTIONS)},D=${JSON.stringify(DEFAULTS)},R=document.documentElement;
function clean(o){var d=Object.assign({},D);for(var k in O)if(o&&O[k].indexOf(o[k])>=0)d[k]=o[k];if(o&&/^#[0-9A-Fa-f]{6}$/.test(o.brand))d.brand=o.brand;return d}
function apply(o){var d=clean(o);for(var k in O)d[k]===D[k]?R.removeAttribute("data-d-"+k):R.setAttribute("data-d-"+k,d[k]);R.style.setProperty("--brand",d.brand);window.__design=d;return d}
window.__applyDesign=apply;var o=null;
try{o=JSON.parse(localStorage.getItem("${STORE}"))}catch(e){}
try{var u=new URL(location.href),q=u.searchParams.get("${PARAM}");if(q!==null){o={};q.split("-").forEach(function(x){var p=x.split(".");o[p[0]]=p[1];if(p[0]==="set"&&p[2])o.brand="#"+p[2]});u.searchParams.delete("${PARAM}");history.replaceState(history.state,"",u.pathname+u.search+u.hash);localStorage.setItem("${STORE}",JSON.stringify(clean(o)))}}catch(e){}
apply(o)})()`;
