import type { MedusaContainer } from "@medusajs/framework/types";
import { Modules } from "@medusajs/framework/utils";
import { z } from "@medusajs/framework/zod";
import { hasPhoto, invalid, line, link, optional, photo, productInfo, read, words } from "./fields";
import { HOMEPAGE } from "../modules/homepage";
import type HomepageService from "../modules/homepage/service";

export const MAX_SECTIONS = 30;
export const homepage = (c: MedusaContainer) => c.resolve<HomepageService>(HOMEPAGE);
/** These can be added and deleted. The others are part of the website and can only be hidden. */
export const ADDABLE = ["products", "banners"];

/** Gives each section a name that is the same in every copy of the shop: its type, numbered by age when there are several. Designs use it. */
export function withKeys<T extends { id: string; type: string; created_at: Date | string }>(list: T[]) {
  const n: Record<string, number> = {}, key = new Map<string, string>();
  for (const s of [...list].sort((a, b) => +new Date(a.created_at) - +new Date(b.created_at) || a.id.localeCompare(b.id))) { n[s.type] = (n[s.type] ?? 0) + 1; key.set(s.id, s.type + (n[s.type] > 1 ? n[s.type] : "")); }
  return list.map((s) => ({ ...s, key: key.get(s.id)! }));
}

const title = line("a heading", 80), text = words("the text", 200), ids = z.array(z.string().max(100)).max(10, "Choose up to 10 products.").default([]).transform((l) => [...new Set(l)]);
const plain = z.object({ title, settings: z.object({}).default({}) }), withText = plain.extend({ text });
const banner = z.object({
  kind: z.enum(["link", "code"]), title: line("a headline for every banner", 60), text: words("the banner text", 140), tone: z.enum(["grey", "cream"]).default("grey"),
  button: words("the banner link text", 30), link, product_id: optional(z.string().max(100)), image_url: photo, code: optional(z.string().max(40).transform((s) => s.toUpperCase())),
}).superRefine((b, c) => {
  const no = (message: string) => c.addIssue({ code: "custom", message });
  if (b.kind === "link" && (!b.link || !b.button)) no("Add the link and link text for every banner.");
  if (b.kind === "code" && !b.code) no("Add the offer code.");
});
const TYPES: Record<string, z.ZodTypeAny> = {
  trust: z.object({ settings: z.object({ items: z.array(z.object({ title: line("a heading for every promise", 30), text: words("each promise", 50) })).length(4, "Fill in all 4 promises.") }) }),
  categories: plain, popular: plain, ranges: plain, small: plain, recent: plain, guides: plain, finder: withText, setups: withText,
  savings: withText.extend({ settings: z.object({ product_ids: ids }) }), pro: withText.extend({ settings: z.object({ product_ids: ids }) }),
  products: withText.extend({ settings: z.object({ source: z.enum(["picked", "best", "new", "savings", "category"], { message: "Choose which products to show." }), category: optional(z.string().max(200)), product_ids: ids, background: z.enum(["white", "grey", "cream"]).default("white"), button: words("the button text", 24), link }) }),
  banners: z.object({ settings: z.object({ banners: z.array(banner).min(1, "Add at least one banner.").max(3, "Use up to 3 banners.") }) }),
};
type Read = { title?: string; text?: string; settings: { product_ids?: string[]; source?: string; category?: string | null; button?: string; link?: string | null; banners?: z.output<typeof banner>[] } };

/** Every product a section refers to. */
export const usedProducts = (s: { settings: unknown }) => { const x = s.settings as Read["settings"]; return [...(x.product_ids ?? []), ...(x.banners ?? []).flatMap((b) => b.product_id ?? [])]; };

/** Checks what the admin typed and returns the fields to save. */
export async function readSection(c: MedusaContainer, type: string, body: unknown) {
  if (!TYPES[type]) throw invalid("Choose what to add.");
  const b = read(TYPES[type], body) as Read, x = b.settings, info = await productInfo(c, usedProducts(b));
  if (usedProducts(b).some((id) => !info.has(id))) throw invalid("One of these products no longer exists. Remove it and try again.");
  if (type === "products") {
    if (x.source === "picked" && !x.product_ids!.length) throw invalid("Choose at least one product.");
    if (x.source === "category" && !x.category) throw invalid("Choose a category.");
    if (!!x.button !== !!x.link) throw invalid("Add both the button text and its link, or leave both empty.");
    if (x.source !== "picked") x.product_ids = [];
    if (x.source !== "category") x.category = null;
  }
  for (const v of x.banners ?? []) {
    if (v.kind === "code") {
      const [found] = await c.resolve(Modules.PROMOTION).listPromotions({ code: [v.code!], status: ["active"] });
      if (!found) throw invalid(`There is no active offer with the code ${v.code}. Create it under Promotions first.`);
      Object.assign(v, { button: "", link: null, product_id: null, image_url: null });
    } else {
      v.code = null;
      if (v.image_url) v.product_id = null;
      if (v.product_id && !hasPhoto(info.get(v.product_id)!)) throw invalid(`${info.get(v.product_id)!.title} has no photo on the website yet. Choose another product or upload a photo.`);
    }
  }
  return { title: b.title ?? "", text: b.text ?? "", settings: x as Record<string, unknown> };
}
