import type { MedusaContainer } from "@medusajs/framework/types";
import { ContainerRegistrationKeys, MedusaError } from "@medusajs/framework/utils";
import { z } from "@medusajs/framework/zod";
import { updateProductsWorkflow } from "@medusajs/medusa/core-flows";
import { hasPhoto, invalid, line, words } from "./fields";
import { homepage } from "./homepage";
import { type Item, menus } from "./menus";
import { slides } from "./slides";

/* The website has main categories with product types inside. A product sits in one main category and at most one of its types. */
type Product = { id: string; title: string; thumbnail: string | null; status: string; external_id: string | null; categories: { id: string }[] };
export type Type = { id: string; name: string; handle: string; about: string; visible: boolean; parent_id: string | null; products: number; photo: string | null };
export type Main = Type & { types: Type[] };
const query = (c: MedusaContainer) => c.resolve(ContainerRegistrationKeys.QUERY);
const gone = () => new MedusaError(MedusaError.Types.NOT_FOUND, "This category no longer exists.");

export async function categories(c: MedusaContainer): Promise<{ list: Main[]; loose: string[] }> {
  const [{ data: cats }, { data }] = await Promise.all([
    query(c).graph({ entity: "product_category", fields: ["id", "name", "handle", "description", "is_active", "is_internal", "rank", "parent_category_id"] }),
    query(c).graph({ entity: "product", fields: ["id", "title", "thumbnail", "status", "external_id", "categories.id"] }),
  ]), products = data as unknown as Product[], inside = new Map<string, Product[]>(), mains = new Set(cats.filter((x) => !x.parent_category_id).map((x) => x.id));
  for (const p of products) for (const x of p.categories ?? []) if (x) (inside.get(x.id) ?? inside.set(x.id, []).get(x.id)!).push(p);
  const row = (x: any): Type => { const l = inside.get(x.id) ?? []; return { id: x.id, name: x.name, handle: x.handle, about: x.description ?? "", visible: x.is_active && !x.is_internal, parent_id: x.parent_category_id ?? null, products: l.length, photo: l.find((p) => hasPhoto(p))?.thumbnail ?? null }; };
  const sorted = [...cats].sort((a, b) => (a.rank ?? 0) - (b.rank ?? 0));
  return { list: sorted.filter((x) => mains.has(x.id)).map((m) => ({ ...row(m), types: sorted.filter((x) => x.parent_category_id === m.id).map(row) })), loose: products.filter((p) => !(p.categories ?? []).some((x) => x && mains.has(x.id))).map((p) => p.id) };
}
/** One category, and the main category it sits in when it is a product type. */
export async function category(c: MedusaContainer, id: string) {
  const { list } = await categories(c), main = list.find((m) => m.id === id);
  if (main) return { it: main as Type, main, parent: null, list };
  const parent = list.find((m) => m.types.some((t) => t.id === id));
  if (!parent) throw gone();
  return { it: parent.types.find((t) => t.id === id)!, main: null, parent, list };
}
export const NAME = line("a name", 60), ABOUT = words("the description", 300), SLUG = (s: string) => s.toLowerCase().normalize("NFKD").replace(/&/g, " and ").replace(/[^a-z0-9]+/g, "-").replace(/^-+|-+$/g, "").slice(0, 80).replace(/-+$/, "") || "group";
/** Two with the same name cannot be told apart in the menus and filters. */
export const unused = (name: string, among: { id?: string; name: string }[], id?: string) => { if (among.some((x) => x.id !== id && x.name.toLowerCase() === name.toLowerCase())) throw invalid(`There is already one called ${name}.`); };
export const PICK = z.object({ add: z.array(z.string().max(100)).max(100).default([]), remove: z.array(z.string().max(100)).max(100).default([]) });

/** Puts products in a category, taking them out of the one they were in, or takes them out of it. */
export async function move(c: MedusaContainer, id: string, add: string[], remove: string[]) {
  const { it, main, parent } = await category(c, id), ids = [...new Set([...add, ...remove])];
  if (!ids.length) return;
  const { data } = await query(c).graph({ entity: "product", fields: ["id", "categories.id"], filters: { id: ids } });
  if (data.length !== ids.length) throw invalid("One of these products no longer exists. Refresh the page.");
  const now = new Map(data.map((p: any) => [p.id as string, ((p.categories ?? []) as any[]).filter(Boolean).map((x) => x.id as string)]));
  const to = (p: string) => { const type = main?.types.find((t) => now.get(p)!.includes(t.id)); return add.includes(p) ? (parent ? [parent.id, it.id] : type ? [it.id, type.id] : [it.id]) : now.get(p)!.filter((x) => x !== it.id && !main?.types.some((t) => t.id === x)); };
  await updateProductsWorkflow(c).run({ input: { products: ids.map((p) => ({ id: p, category_ids: to(p) })) } });
}

/** Links to a product type use its name, so a new name must reach every menu, banner and slide that links to it. */
export async function renameType(c: MedusaContainer, main: string, from: string, to: string) {
  const path = `/categories/${main}`;
  const url = (s: string) => { if (!s.startsWith(`${path}?`)) return s; const [u, hash] = s.split("#"), q = new URLSearchParams(u.slice(path.length + 1)); if (q.get("sub") !== from) return s; q.set("sub", to); return `${path}?${q}${hash ? `#${hash}` : ""}`; };
  const deep = (v: unknown): unknown => (typeof v === "string" ? url(v) : Array.isArray(v) ? v.map(deep) : v && typeof v === "object" ? Object.fromEntries(Object.entries(v).map(([k, x]) => [k, deep(x)])) : v);
  const changed = (a: unknown, b: unknown) => JSON.stringify(a) !== JSON.stringify(b), swap = (l: string[]) => l.map((n) => (n === from ? to : n));
  for (const m of await menus(c).listSiteMenus({}, { take: 50 })) {
    const next = deep(m.settings) as Record<string, unknown>;
    if (m.key === "categories") next.items = (next.items as Item[]).map((i) => (i.handle === main ? { ...i, type_order: swap(i.type_order), hidden_types: swap(i.hidden_types) } : i));
    if (changed(m.settings, next)) await menus(c).updateSiteMenus({ id: m.id, settings: next });
  }
  for (const s of await homepage(c).listHomeSections({}, { take: 100 })) { const next = deep(s.settings) as Record<string, unknown>; if (changed(s.settings, next)) await homepage(c).updateHomeSections({ id: s.id, settings: next }); }
  for (const s of await slides(c).listHomeSlides({}, { take: 100 })) if (s.link && url(s.link) !== s.link) await slides(c).updateHomeSlides({ id: s.id, link: url(s.link) });
}

const PAGE = 20;
/** The products in a category or collection, a page at a time. */
export async function productsIn(c: MedusaContainer, filters: Record<string, unknown>, q: Record<string, unknown>) {
  const skip = Math.max(0, Math.floor(Number(q.offset)) || 0), term = String(q.q ?? "").trim().slice(0, 100);
  const { data, metadata } = await query(c).graph({ entity: "product", fields: ["id", "title", "thumbnail", "status", "categories.name", "categories.parent_category_id"], filters: { ...filters, ...(term ? { q: term } : {}) } as never, pagination: { skip, take: PAGE, order: { title: "ASC", id: "ASC" } } });
  return { count: metadata?.count ?? data.length, offset: skip, limit: PAGE, products: (data as any[]).map((p) => { const l = (p.categories ?? []).filter(Boolean); return { id: p.id, title: p.title, thumbnail: p.thumbnail, hidden: p.status !== "published", where: [l.find((x: any) => !x.parent_category_id)?.name, l.find((x: any) => x.parent_category_id)?.name].filter(Boolean) }; }) };
}
