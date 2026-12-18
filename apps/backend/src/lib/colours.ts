import { z } from "@medusajs/framework/zod";

/** Colours chosen under Colours in the admin. Empty means the built-in Etzin colour. */
export const DEFAULTS = {
  primary: "#0B2674", primary_dark: "#071A52", accent: "#D3A148", tint: "#E9EDF6", text: "#151B2E", heading: "#0B2674", button: "#0B2674",
  admin_navy: "#0B2674", admin_gold: "#D3A148",
} as const;
export type ColourKey = keyof typeof DEFAULTS;
const hex = z.string().trim().regex(/^#[0-9a-fA-F]{6}$/, "Use a colour like #0B2674.").transform((s) => s.toUpperCase()).nullable().default(null);
export const ThemeBody = z.object(Object.fromEntries(Object.keys(DEFAULTS).map((k) => [k, hex])) as Record<ColourKey, typeof hex>);

const lum = (h: string) => { const c = [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16) / 255).map((v) => (v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4)); return 0.2126 * c[0] + 0.7152 * c[1] + 0.0722 * c[2]; };
/** WCAG contrast between two colours, 1 to 21. */
export const contrast = (a: string, b: string) => { const [x, y] = [lum(a), lum(b)].sort((p, q) => q - p); return (x + 0.05) / (y + 0.05); };

/** Pairs that must stay readable: the colour, what sits on it, the minimum, and what to tell the admin. */
export const CHECKS: { a: ColourKey; b: ColourKey | "#FFFFFF"; min: number; say: string }[] = [
  { a: "primary", b: "#FFFFFF", min: 4.5, say: "White text on the main colour is hard to read. Choose a darker main colour." },
  { a: "primary_dark", b: "#FFFFFF", min: 4.5, say: "White text on the dark colour is hard to read. Choose a darker dark colour." },
  { a: "button", b: "#FFFFFF", min: 4.5, say: "White text on the button colour is hard to read. Choose a darker button colour." },
  { a: "text", b: "#FFFFFF", min: 7, say: "The text colour is too light to read comfortably. Choose a darker text colour." },
  { a: "heading", b: "#FFFFFF", min: 4.5, say: "Headings in this colour are hard to read on white. Choose a darker heading colour." },
  { a: "accent", b: "primary_dark", min: 4.5, say: "Highlight buttons use the dark colour for their text, and the two are too close. Choose a lighter highlight or a darker dark colour." },
  { a: "tint", b: "text", min: 7, say: "Text on the section background is hard to read. Choose a lighter section background." },
  { a: "admin_navy", b: "#FFFFFF", min: 4.5, say: "White text on the admin menu colour is hard to read. Choose a darker admin menu colour." },
];
/** The full set with defaults filled in, and the first readability problem if any. */
export function readTheme(t: Partial<Record<ColourKey, string | null>>) {
  const full = Object.fromEntries(Object.entries(DEFAULTS).map(([k, v]) => [k, t[k as ColourKey] ?? v])) as Record<ColourKey, string>;
  const bad = CHECKS.find((c) => contrast(full[c.a], c.b.startsWith("#") ? c.b : full[c.b as ColourKey]) < c.min);
  return { full, problem: bad?.say ?? null };
}
