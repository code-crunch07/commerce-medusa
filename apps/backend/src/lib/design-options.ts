/** The design choices, shared by the admin page and the check on saving. The website has the same list in apps/storefront/src/lib/design.ts: change both together.
 * The first choice of each one is the normal design. */
export type Choice = { key: string; title: string; /** Shown as separate boxes. */ boxes?: boolean; options: [string, string][] };
export const SETS: { value: string; name: string; colours: string[] }[] = [
  { value: "shop", name: "From the Colours page", colours: [] },
  { value: "forest", name: "Forest and brass", colours: ["#1F4D3A", "#C9A227", "#E8EFEA"] },
  { value: "charcoal", name: "Charcoal and amber", colours: ["#2B2F36", "#F2A93B", "#EEEFF1"] },
  { value: "teal", name: "Teal and sand", colours: ["#0E5A63", "#E3B96B", "#E6F0F0"] },
  { value: "rose", name: "Wine and blush", colours: ["#7A1F3D", "#EBB8A6", "#F8EDEC"] },
  { value: "plum", name: "Plum and gold", colours: ["#47295E", "#D9B45B", "#F1ECF5"] },
  { value: "black", name: "Black and white", colours: ["#17171A", "#D6D6DA", "#F2F2F3"] },
  { value: "brand", name: "One brand colour", colours: [] },
];
export const TABS: { name: string; show: "home" | "list" | "product"; /** The part of the page the preview scrolls to. */ at?: "foot"; sections?: boolean; choices: Choice[] }[] = [
  { name: "Look", show: "home", choices: [
    { key: "style", title: "Shop design", boxes: true, options: [["classic", "Classic"], ["jewel", "Jewellery"], ["fashion", "Fashion"]] },
    { key: "font", title: "Heading font", options: [["clean", "Clean"], ["elegant", "Elegant"], ["friendly", "Friendly"], ["bold", "Bold"]] },
    { key: "body", title: "Text font", boxes: true, options: [["archivo", "Archivo"], ["poppins", "Poppins"], ["dm", "DM Sans"], ["jakarta", "Jakarta"], ["lora", "Lora"]] },
    { key: "edge", title: "Corners", options: [["square", "Square"], ["round", "Rounded"]] },
    { key: "mode", title: "Background", options: [["light", "Light"], ["dark", "Dark"]] },
    { key: "width", title: "Page width", options: [["wide", "Wide"], ["boxed", "Boxed"]] },
    { key: "motion", title: "Animations", options: [["on", "On"], ["off", "Off"]] },
  ] },
  { name: "Header", show: "home", choices: [
    { key: "head", title: "Header style", boxes: true, options: [["classic", "Classic"], ["centre", "Logo in the middle"], ["colour", "Brand colour"], ["slim", "One row"], ["tint", "Soft colour"], ["float", "Floating box"], ["fine", "Fine line"]] },
    { key: "menu", title: "Menu bar style", boxes: true, options: [["classic", "Classic"], ["centre", "Centred"], ["colour", "Brand colour"], ["buttons", "Buttons"]] },
    { key: "drop", title: "Drop-down menu style", boxes: true, options: [["photos", "Small photos"], ["list", "Names only"], ["tiles", "Large photos"]] },
    { key: "nav", title: "Menu bar on computers", options: [["on", "Shown"], ["off", "Menu button only"]] },
    { key: "mega", title: "Large drop-down menus", options: [["on", "On"], ["off", "Off"]] },
    { key: "search", title: "Search box on computers", options: [["bar", "Beside the logo"], ["full", "Full width"]] },
  ] },
  { name: "Home", show: "home", sections: true, choices: [
    { key: "slide", title: "Slider style", boxes: true, options: [["classic", "Classic"], ["centre", "Centred"], ["half", "Half photo"], ["colour", "Brand colour"], ["boxed", "Boxed"], ["flip", "Photo first"], ["panel", "Words in a box"], ["full", "Full screen"], ["slim", "Slim"]] },
    { key: "move", title: "How slides change", options: [["fade", "Fade"], ["slide", "Slide across"], ["zoom", "Zoom"]] },
    { key: "dots", title: "Dots below the slides", options: [["off", "Hidden"], ["on", "Shown"]] },
  ] },
  { name: "Products", show: "list", choices: [
    { key: "card", title: "Product card style", boxes: true, options: [["classic", "Classic"], ["framed", "Framed"], ["simple", "Simple"], ["centre", "Centred"], ["raised", "Raised panel"], ["tall", "Tall photo"], ["soft", "Soft colour"], ["side", "Photo beside"], ["over", "Name on photo"]] },
    { key: "view", title: "Show products as", options: [["grid", "Grid"], ["list", "List"]] },
    { key: "row", title: "Products per row on computers", options: [["auto", "Automatic"], ["3", "3"], ["4", "4"], ["5", "5"]] },
    { key: "phone", title: "Products per row on phones", options: [["2", "2"], ["1", "1"]] },
    { key: "filters", title: "Filters on computers", options: [["left", "On the left"], ["top", "On top"]] },
    { key: "count", title: "Product counts in filters", options: [["on", "Shown"], ["off", "Hidden"]] },
    { key: "more", title: "Loading more products", options: [["button", "Show more button"], ["scroll", "While scrolling"]] },
  ] },
  { name: "Product page", show: "product", choices: [
    { key: "page", title: "Page layout", boxes: true, options: [["classic", "Classic"], ["flip", "Details first"], ["gallery", "All photos shown"], ["buybox", "Separate buy box"], ["centre", "Large photo on top"], ["boxed", "Details in a box"]] },
    { key: "info", title: "Description and details", boxes: true, options: [["side", "Side by side"], ["one", "One column"], ["cards", "In boxes"]] },
    { key: "cols", title: "Photo and details", options: [["photo", "Larger photo"], ["even", "Equal halves"]] },
    { key: "photo", title: "Photo shape", options: [["square", "Square"], ["tall", "Tall"]] },
    { key: "thumbs", title: "Small photos", options: [["left", "On the left"], ["below", "Below"]] },
    { key: "key", title: "Key features by the price", options: [["on", "Shown"], ["off", "Hidden"]] },
    { key: "rel", title: "Related products", options: [["grid", "Grid"], ["row", "Sliding row"]] },
  ] },
  { name: "Footer", show: "home", at: "foot", choices: [
    { key: "foot", title: "Footer style", boxes: true, options: [["classic", "Classic"], ["dark", "Dark"], ["centre", "Centred"], ["news", "Newsletter first"], ["short", "Short"], ["light", "White"], ["split", "Two parts"], ["boxed", "Boxed"], ["name", "Large shop name"]] },
  ] },
];
export type Design = Record<string, string>;
export const ALLOWED: Record<string, string[]> = { set: SETS.map((s) => s.value), ...Object.fromEntries(TABS.flatMap((t) => t.choices.map((c) => [c.key, c.options.map(([v]) => v)]))) };
export const NORMAL: Design = { ...Object.fromEntries(Object.entries(ALLOWED).map(([k, v]) => [k, v[0]])), brand: "#0B2674" };
const HEX = /^#[0-9A-Fa-f]{6}$/;
/** Keeps the choices we know and fills in the rest from the normal design. */
export const cleanDesign = (o: unknown): Design => {
  const from = (o && typeof o === "object" ? o : {}) as Record<string, unknown>, d = { ...NORMAL };
  for (const k of Object.keys(ALLOWED)) if (typeof from[k] === "string" && ALLOWED[k].includes(from[k] as string)) d[k] = from[k] as string;
  if (typeof from.brand === "string" && HEX.test(from.brand)) d.brand = from.brand.toUpperCase();
  return d;
};
/** A homepage order is written as section keys from top to bottom, with a 0 before the hidden ones: "trust.0categories.popular". */
export const HOME = /^0?[a-z]+\d*(\.0?[a-z]+\d*){0,39}$/;
/** Puts sections in that order. Ones it does not mention keep their place at the end and stay as they are. */
export function arrange<T extends { key: string; visible: boolean }>(list: T[], home: string): T[] {
  const out: T[] = [];
  for (const t of home ? home.split(".") : []) { const off = t[0] === "0", x = list.find((s) => s.key === (off ? t.slice(1) : t)); if (x && !out.some((o) => o.key === x.key)) out.push({ ...x, visible: !off }); }
  return [...out, ...list.filter((x) => !out.some((o) => o.key === x.key))];
}
export const homeCode = (list: { key: string; visible: boolean }[]) => list.map((x) => (x.visible ? "" : "0") + x.key).join(".");
/** Reads a link made with "Copy this design" on the demo website. Null when it holds no design. */
export function readLink(text: string): { design: Design; home: string } | null {
  let code: string | null;
  try { code = new URL(text.trim()).searchParams.get("design"); } catch { return null; }
  if (code === null) return null;
  let home = "";
  const o: Design = {}, parts = code.split("-").filter(Boolean).map((x) => x.split("."));
  for (const [k, v, hex, ...more] of parts) {
    if (k === "home") { const h = [v, hex, ...more].filter((x) => x !== undefined).join("."); if (HOME.test(h)) home = h; continue; }
    if (!ALLOWED[k]?.includes(v)) continue; o[k] = v; if (k === "set" && hex) o.brand = `#${hex}`; }
  return parts.length && !home && !Object.keys(o).length ? null : { design: cleanDesign(o), home };
}
const lum = (h: string) => { const c = [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16) / 255).map((v) => (v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4)); return 0.2126 * c[0] + 0.7152 * c[1] + 0.0722 * c[2]; };
const clear = (h: string) => 1.05 / (lum(h) + 0.05) >= 4.5;
/** Darkens a brand colour just enough for white text on it to stay readable. */
export const readable = (hex: string) => { let h = hex; while (!clear(h)) h = "#" + [1, 3, 5].map((i) => Math.floor(parseInt(h.slice(i, i + 2), 16) * 0.95).toString(16).padStart(2, "0")).join(""); return h.toUpperCase(); };
