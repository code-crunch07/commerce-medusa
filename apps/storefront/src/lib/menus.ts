import "server-only";
import type { NavCategory } from "@/components/header";
import { cleanDesign, DEFAULTS } from "./design";
import type { Details } from "./details";
import { byRank, kept, sellable, toCard, typesIn, typeThumb, type Catalogue } from "./catalogue";

/** Menus, set under Menus in the admin. The backend checks them when they are saved (src/lib/menus.ts there). */
export type MenuLink = { label: string; url: string };
type Saved = MenuLink & { visible: boolean };
type Item = { handle: string; label: string; bar: boolean; visible: boolean; type_order: string[]; hidden_types: string[]; product_id: string | null };
type Row = { design?: unknown; theme?: Partial<Record<"primary" | "primary_dark" | "accent" | "tint" | "text" | "heading" | "button", string | null>>; brand?: { logo: string | null; favicon: string | null }; contact: Omit<Details, "offer" | "delivery" | "name" | "type" | "ring" | "visits" | "cards" | "helper">; shop: Pick<Details, "name" | "type">; offer?: { code: string; text: string }; top?: { text: string; offer: string; code: string | null; links: Saved[] }; main?: { links: Saved[] }; phone?: { first: Saved[]; last: Saved[] }; footer?: { columns: { title: string; links: Saved[] }[]; legal: Saved[] }; categories?: { items: Item[] } };
export type HeaderMenus = { /** Null when a shop has no logo yet: its name is written instead. */ logo: string | null; text: string; offer: [string, string, string]; top: MenuLink[]; main: MenuLink[]; first: MenuLink[]; last: MenuLink[] };
export type FooterMenus = { columns: { title: string; links: MenuLink[] }[]; legal: MenuLink[] };

const shown = (l?: Saved[]) => (l ?? []).filter((x) => x.visible).map(({ label, url }) => ({ label, url }));
/** Splits "Use code SAVE10 for 10% off" around its code. */
const around = (offer: string, code: string | null): [string, string, string] => { const i = code ? offer.toUpperCase().indexOf(code) : -1; return i < 0 ? [offer, "", ""] : [offer.slice(0, i), offer.slice(i, i + code!.length), offer.slice(i + code!.length)]; };

const HEX = /^#[0-9A-Fa-f]{6}$/;
/** The colours chosen under Colours in the admin, as CSS. Empty when the built-in colours are used. */
export async function getThemeCss() {
  let t: Row["theme"]; try { t = (await load()).menus.theme; } catch { return ""; }
  if (!t) return "";
  const ok = (k: keyof NonNullable<Row["theme"]>) => { const v = t![k]; return v && HEX.test(v) ? v : null; };
  const v: string[] = [], primary = ok("primary"), dark = ok("primary_dark"), accent = ok("accent"), tint = ok("tint"), text = ok("text"), heading = ok("heading"), button = ok("button");
  if (primary) v.push(`--primary:${primary}`);
  if (dark) v.push(`--primary-dark:${dark}`);
  if (accent) v.push(`--accent:${accent}`, `--accent-hover:color-mix(in srgb,${accent} 80%,#fff)`, `--accent-light:color-mix(in srgb,${accent} 14%,#fff)`);
  if (tint) v.push(`--tint:${tint}`, `--bg:color-mix(in srgb,${tint} 50%,#fff)`, `--line:color-mix(in srgb,${tint} 88%,#000)`);
  if (text) v.push(`--text:${text}`, `--muted:color-mix(in srgb,${text} 72%,#fff)`);
  if (button) v.push(`--button:${button}`, `--button-dark:color-mix(in srgb,${button} 70%,#000)`);
  let css = v.length ? `html:root{${v.join(";")}}` : "";
  // Headings on light backgrounds only: words on dark pictures and in the footer stay white.
  if (heading) css += `main :is(h1,h2,.hzh):not(.hzb.light *,.xs *){color:${heading}}`;
  return css;
}
/** The design chosen under Design in the admin. */
export async function getDesign() { try { return cleanDesign((await load()).menus.design); } catch { return DEFAULTS; } }
/** The browser icon uploaded under Logo and icon, if any. */
export async function getFavicon() { try { return (await load()).menus.brand?.favicon ?? null; } catch { return null; } }
const load = () => kept<{ menus: Row; ring?: boolean; visits?: boolean; cards?: boolean; helper?: { hello: string } | null; delivery: Details["delivery"] }>("/store/menus");
export async function getDetails(): Promise<Details> { const { menus: m, delivery, ring, visits, cards, helper } = await load(); return { ...m.contact, ...m.shop, ring: !!ring, visits: !!visits, cards: !!cards, helper: helper?.hello ?? null, delivery: delivery ?? { charge: null, free_over: null }, offer: m.offer ? { code: m.offer.code, text: m.offer.text } : null }; }
export async function getMenus({ products, categories }: Catalogue) {
  const { menus: m, visits, cards } = await load(), items = m.categories?.items ?? [];
  const header: HeaderMenus = { logo: m.brand?.logo ?? (m.shop.name === "Etzin" ? "/logo.png" : null), text: m.top?.text ?? "", offer: around(m.top?.offer ?? "", m.top?.code ?? null), top: shown(m.top?.links), main: shown(m.main?.links), first: shown(m.phone?.first), last: shown(m.phone?.last) };
  const footer: FooterMenus = { columns: (m.footer?.columns ?? []).map((c) => ({ title: c.title, links: shown(c.links) })).filter((c) => c.links.length), legal: shown(m.footer?.legal) };
  // Pages that were switched on get a link by themselves, unless the shop placed one.
  for (const [on, label, url] of [[visits, "Book a visit", "/visit"], [cards, "Gift cards", "/gift-cards"]] as const) if (on && ![...footer.columns.flatMap((c) => c.links), ...footer.legal].some((l) => l.url === url)) { if (footer.columns[0]) footer.columns[0].links.push({ label, url }); else footer.columns.push({ title: "Shop", links: [{ label, url }] }); }
  /* new categories join at the end until they are arranged in the admin */
  const order = [...items.flatMap((i) => { const c = categories.find((x) => x.handle === i.handle); return c ? [{ c, i }] : []; }), ...categories.filter((c) => !items.some((i) => i.handle === c.handle)).map((c) => ({ c, i: undefined }))];
  const cats: NavCategory[] = order.filter((x) => x.i?.visible !== false).map(({ c, i }) => {
    const l = products.filter((p) => p.category === c.handle), f = (i?.product_id ? products.find((p) => p.pid === i.product_id && sellable(p)) : undefined) ?? l.filter(sellable).sort(byRank)[0];
    const at = (n: string) => { const k = i?.type_order.indexOf(n) ?? -1; return k < 0 ? 999 : k; };
    return {
      handle: c.handle, name: c.name, short: i?.label ?? c.short, bar: !!i?.bar, count: l.length, best: !!f?.rank, feature: f ? toCard(f) : null,
      types: typesIn(l).filter(([n]) => !i?.hidden_types.includes(n)).sort((a, b) => at(a[0]) - at(b[0])).map(([name, count]) => ({ name, count, image: typeThumb(l, c.handle, name)?.image ?? null })),
    };
  }).filter((c) => c.count);
  return { header, footer, cats };
}
