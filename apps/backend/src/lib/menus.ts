import { stateOf } from "./shop-offers";
import { readTheme, ThemeBody } from "./colours";
import { ALLOWED, cleanDesign, OFF, readable } from "./design-options";
import type { MedusaContainer } from "@medusajs/framework/types";
import { ContainerRegistrationKeys, Modules } from "@medusajs/framework/utils";
import { z } from "@medusajs/framework/zod";
import { MENUS } from "../modules/menus";
import type MenusService from "../modules/menus/service";
import { hasPhoto, invalid, line, link, optional, productInfo, read, words } from "./fields";

export const menus = (c: MedusaContainer) => c.resolve<MenusService>(MENUS);
/** The main bar has room for this many categories next to the other links. */
export const MAX_BAR = 6;

const url = link.refine((v) => v !== null, "Add an address for every link.");
const links = (max: number) => z.array(z.object({ label: line("a name for every link", 30), url, visible: z.boolean().default(true) })).max(max, `Use up to ${max} links in each list.`);
const names = z.array(z.string().max(200)).max(100).default([]).transform((l) => [...new Set(l)]);
const item = z.object({ handle: z.string().min(1).max(200), label: line("a menu name for every category", 24), bar: z.boolean(), visible: z.boolean(), type_order: names, hidden_types: names, product_id: optional(z.string().max(100)) });
const number = (name: string) => z.string().default("").transform((s) => s.trim().replace(/\s+/g, " ")).pipe(z.string().regex(/^\+\d[\d ()-]{8,20}$/, `Write the ${name} number with its country code, such as +91 99208 02222.`));
const time = z.string().regex(/^([01]\d|2[0-3]):[0-5]\d$/, "Choose an opening and closing time.");
const day = z.tuple([time, time]).refine(([a, b]) => a < b, "Closing time must be after opening time.").nullable();
const profile = optional(z.string().max(300).regex(/^https:\/\/[^\s"'<>\\]+$/, "Social and map links must start with https://"));
/** Used until contact details are saved in the admin. */
export const CONTACT = {
  whatsapp: "+91 99208 02222", phone: "+91 22-49722666", email: "etzinindia@hotmail.com",
  address: ["Sahar Cargo Estate 106/A, J B Nagar", "Andheri East, Mumbai 400099"], landmark: "Near Bombay Cambridge School Lane", map: "https://www.google.com/maps/search/?api=1&query=Sahar+Cargo+Estate+J+B+Nagar+Andheri+East+Mumbai" as string | null,
  hours: { weekdays: ["09:30", "18:00"], saturday: ["10:00", "16:00"], sunday: null } as Record<"weekdays" | "saturday" | "sunday", [string, string] | null>,
  social: { instagram: "https://www.instagram.com/etzinindia/", youtube: "https://www.youtube.com/@etzinofficial", facebook: "https://www.facebook.com/profile.php?id=100076257080741" } as Record<"instagram" | "youtube" | "facebook", string | null>,
};
const photo = z.string().trim().max(500).regex(/^https?:\/\/[^\s"'<>]+$/, "Upload the photo again.").nullable().default(null);
/** What the shop is called, and what it sells. The type picks the website's wording, filters and guides (src/lib/kind.ts there). */
export const TYPES = ["electronics", "jewellery", "fashion"] as const;
export type Shop = { name: string; type: (typeof TYPES)[number] };
export const SHOP: Shop = { name: "Etzin", type: "electronics" };
export async function getShop(c: MedusaContainer): Promise<Shop> { const [m] = await menus(c).listSiteMenus({ key: "shop" }, { take: 1 }); return { ...SHOP, ...(m?.settings as Partial<Shop> | undefined) }; }
const MENU = {
  shop: z.object({ name: line("the shop name", 40).pipe(z.string().regex(/^[^<>{}"\\]+$/, "Use only letters, numbers and simple signs in the shop name.")), type: z.enum(TYPES, { message: "Choose what the shop sells." }) }),
  contact: z.object({
    whatsapp: number("WhatsApp"), phone: number("phone"), email: z.string().default("").transform((s) => s.trim().toLowerCase()).pipe(z.string().max(200).regex(/^[^\s@"'<>]+@[^\s@"'<>]+\.[^\s@"'<>]{2,}$/, "Check the email address.")),
    address: z.array(z.string()).default([]).transform((l) => l.map((s) => s.trim().replace(/\s+/g, " ")).filter(Boolean)).pipe(z.array(z.string().max(80, "Keep each address line to 80 characters.")).min(1, "Add your address.").max(4, "Use up to 4 address lines.")),
    landmark: words("the landmark", 80), map: profile, hours: z.object({ weekdays: day, saturday: day, sunday: day }), social: z.object({ instagram: profile, youtube: profile, facebook: profile }),
  }),
  offer: z.object({ visible: z.boolean(), code: line("the offer code", 40).transform((s) => s.toUpperCase()), text: line("what the offer gives", 40) }),
  top: z.object({ text: words("the message", 50), offer: words("the offer", 50), code: optional(z.string().max(40).transform((s) => s.toUpperCase())), links: links(5) }),
  main: z.object({ links: links(4) }),
  phone: z.object({ first: links(6), last: links(12) }),
  footer: z.object({ columns: z.array(z.object({ title: line("a heading for every column", 30), links: links(12) })).length(4, "The footer has 4 columns."), legal: links(5) }),
  categories: z.object({ items: z.array(item).min(1).max(100) }),
  // Photos uploaded in the admin. Empty means the built-in Etzin logo.
  brand: z.object({ logo: photo, favicon: photo }),
  theme: ThemeBody,
  design: z.record(z.string(), z.string().max(200)).superRefine((d, ctx) => { for (const [k, v] of Object.entries(d)) if (k === "brand" ? !/^#[0-9A-Fa-f]{6}$/.test(v) : k === "off" ? !!v && !OFF.test(v) : !ALLOWED[k]?.includes(v)) ctx.addIssue({ code: "custom", message: "One of the design choices is not known. Refresh the page and try again." }); }),
};
export type Item = z.output<typeof item>;
export const KEYS = Object.keys(MENU);

/** Of these codes, the ones customers can use now. */
export async function activeCodes(c: MedusaContainer, codes: string[]) {
  if (!codes.length) return new Set<string | undefined>();
  const l = await c.resolve(Modules.PROMOTION).listPromotions({ code: codes }, { relations: ["campaign", "campaign.budget"] });
  return new Set<string | undefined>(l.filter((p: any) => !(p.campaign?.budget?.limit != null && Number(p.campaign.budget.used ?? 0) >= Number(p.campaign.budget.limit)) && stateOf({ on: p.status === "active", starts: p.campaign?.starts_at, ends: p.campaign?.ends_at, limit: p.limit, used: Number(p.used ?? 0) }) === "live").map((p) => p.code));
}
const checkCode = async (c: MedusaContainer, code: string) => { if (!(await activeCodes(c, [code])).has(code)) throw invalid(`There is no active offer with the code ${code}. Create it under Promotions first.`); };

/** Checks what the admin typed and returns the settings to save. */
export async function readMenu(c: MedusaContainer, key: string, body: unknown): Promise<Record<string, unknown>> {
  if (key === "top") {
    const b = read(MENU.top, body);
    if (!b.offer) b.code = null;
    if (b.code) {
      if (!b.offer.toUpperCase().includes(b.code)) throw invalid(`The offer text must include the code ${b.code}.`);
      await checkCode(c, b.code);
    }
    return b;
  }
  if (key === "offer") {
    const b = read(MENU.offer, body);
    if (b.visible) await checkCode(c, b.code);
    return b;
  }
  if (key === "categories") {
    const { items } = read(MENU.categories, body);
    if (new Set(items.map((i) => i.handle)).size !== items.length) throw invalid("A category is listed twice. Refresh the page and try again.");
    const on = items.filter((i) => i.visible);
    if (!on.length) throw invalid("Show at least one category.");
    if (on.filter((i) => i.bar).length > MAX_BAR) throw invalid(`The main bar has room for ${MAX_BAR} categories. Take one out first.`);
    const ids = items.flatMap((i) => i.product_id ?? []), info = await productInfo(c, ids);
    for (const id of ids) { const p = info.get(id); if (!p) throw invalid("A featured product no longer exists. Choose another one."); if (!hasPhoto(p)) throw invalid(`${p.title} has no photo on the website yet. Choose another featured product.`); }
    return { items };
  }
  if (key === "theme") {
    const b = read(MENU.theme, body), { problem } = readTheme(b);
    if (problem) throw invalid(problem);
    return b;
  }
  if (key === "design") { const d = cleanDesign(read(MENU.design, body)); return { ...d, brand: readable(d.brand) }; }
  if (key === "shop" || key === "contact" || key === "main" || key === "brand" || key === "phone" || key === "footer") return read(MENU[key], body);
  throw invalid("Unknown menu.");
}

/** Categories and the product types in them, worked out the same way as on the website. */
export async function categoryTypes(c: MedusaContainer) {
  const query = c.resolve(ContainerRegistrationKeys.QUERY);
  const { data: cats } = await query.graph({ entity: "product_category", fields: ["handle", "name", "parent_category_id"], filters: { is_active: true, is_internal: false } });
  const { data: products } = await query.graph({ entity: "product", fields: ["id", "categories.handle", "categories.name", "categories.parent_category_id", "categories.is_active"], filters: { status: "published" }, pagination: { take: 5000, skip: 0, order: { external_id: "ASC" } } });
  const count = new Map<string, Map<string, number>>();
  for (const p of products) {
    type Cat = { is_active?: boolean | null; parent_category_id?: string | null; name: string; handle: string };
    const l = ((p.categories ?? []) as (Cat | null)[]).flatMap((x) => (x?.is_active ? [x] : [])), top = l.find((x: Cat) => !x.parent_category_id), type = l.find((x: Cat) => x.parent_category_id)?.name ?? top?.name;
    if (!top?.handle || !type) continue;
    const m = count.get(top.handle) ?? count.set(top.handle, new Map()).get(top.handle)!;
    m.set(type, (m.get(type) ?? 0) + 1);
  }
  return cats.filter((x) => !x.parent_category_id).map((x) => ({ handle: x.handle!, name: x.name!, types: [...(count.get(x.handle!) ?? [])].sort((a, b) => b[1] - a[1]).map(([name, n]) => ({ name, count: n })) }));
}
