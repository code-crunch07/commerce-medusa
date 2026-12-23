import type { AuthenticatedMedusaRequest, MedusaResponse } from "@medusajs/framework/http";
import { ContainerRegistrationKeys } from "@medusajs/framework/utils";
import { z } from "@medusajs/framework/zod";
import { createProductsWorkflow } from "@medusajs/medusa/core-flows";
import { getShop } from "../../../lib/menus";
import { invalid, line, optional, photo, read, words } from "../../../lib/fields";
import { categories } from "../../../lib/shop-categories";
import { setStock } from "../../../lib/shop-stock";
import { lowLevel } from "../../../lib/low-stock";
import { amount, available, mrpOf, rupeePrice, soldOutIds, stockIds, stockLeft, VARIANT } from "../../../lib/shop-products";

const LIMIT = 20;
export async function GET(req: AuthenticatedMedusaRequest, res: MedusaResponse) {
  const { status = "", q = "", offset = "0" } = req.query as Record<string, string>, skip = Math.max(0, Math.floor(Number(offset)) || 0), term = String(q).trim().slice(0, 100);
  const filters: Record<string, unknown> = { ...(term ? { q: term } : {}), ...(status === "draft" ? { status: ["draft", "proposed", "rejected"] } : {}), ...(status === "no_photo" ? { thumbnail: null } : {}) };
  if (status === "sold_out") { filters.id = await soldOutIds(req.scope); if (!(filters.id as string[]).length) return void res.json({ count: 0, offset: skip, limit: LIMIT, products: [] }); }
  if (status === "no_category") { filters.id = (await categories(req.scope)).loose; if (!(filters.id as string[]).length) return void res.json({ count: 0, offset: skip, limit: LIMIT, products: [] }); }
  const { data, metadata } = await req.scope.resolve(ContainerRegistrationKeys.QUERY).graph({
    entity: "product", fields: ["id", "title", "thumbnail", "status", "categories.name", ...VARIANT.map((f) => `variants.${f}`)], filters: filters as never, pagination: { skip, take: LIMIT, order: { created_at: "DESC", id: "ASC" } },
  });
  const low_level = await lowLevel(), left = await stockLeft(req.scope, stockIds(data.flatMap((p: any) => p.variants)));
  res.json({
    count: metadata?.count ?? data.length, offset: skip, limit: LIMIT,
    products: data.map((p: any) => {
      const prices = p.variants.map((v: any) => Number(rupeePrice(v)?.amount)).filter((n: number) => n > 0), low = prices.length ? Math.min(...prices) : null, cheap = p.variants.find((v: any) => Number(rupeePrice(v)?.amount) === low), stock = p.variants.map((v: any) => available(v, left));
      return { id: p.id, title: p.title, thumbnail: p.thumbnail, status: p.status, categories: (p.categories ?? []).map((c: any) => c.name), low, high: prices.length ? Math.max(...prices) : null, mrp: cheap ? mrpOf(cheap) : null, options: p.variants.length, sold_out: stock.filter((n: number | null) => n === 0).length, stock: stock.some((n: number | null) => n === null) ? null : stock.reduce((s: number, n: number) => s + n, 0), running_low: stock.some((n: number | null) => n !== null && n <= low_level) };
    }),
  });
}

const BODY = z.object({
  title: line("a name", 150), description: z.string().default("").transform((s) => s.trim()).pipe(z.string().max(5000, "Keep the description to 5000 characters.")), category_id: optional(z.string()), photos: z.array(photo).max(12, "Add at most 12 photos."), publish: z.boolean(),
  option: words("the option name", 30), highlights: z.array(words("each highlight", 300)).max(15).default([]), in_the_box: z.array(words("each item in the box", 150)).max(15).default([]), warranty: words("the warranty", 100),
  hsn: optional(z.string().regex(/^\d{4}(\d{2}){0,2}$/, "The HSN code has 4, 6 or 8 digits.")), sku: optional(z.string().max(60, "Keep the SKU to 60 characters.")),
  variants: z.array(z.object({ name: words("each option", 80), price: amount("the price"), mrp: amount("the MRP").nullable(), stock: z.number({ message: "Enter the stock as a whole number." }).int("Enter the stock as a whole number.").min(0).max(1_000_000, "Check the stock. It is very high.").nullable() })).min(1, "Add at least one option.").max(50, "Add at most 50 options."),
});
const slug = (s: string) => s.toLowerCase().normalize("NFKD").replace(/[^a-z0-9]+/g, "-").replace(/^-+|-+$/g, "").slice(0, 80).replace(/-+$/, "") || "product";
/** Adds a product from the Add product page. */
export async function POST(req: AuthenticatedMedusaRequest, res: MedusaResponse) {
  const b = read(BODY, req.body), query = req.scope.resolve(ContainerRegistrationKeys.QUERY), several = !!b.option, names = b.variants.map((v) => v.name.toLowerCase());
  if (several && names.some((n) => !n)) throw invalid("Give every option a name.");
  if (several ? new Set(names).size !== names.length : names.length > 1) throw invalid(several ? "Two options have the same name." : "Say what differs between the options, such as Color.");
  for (const v of b.variants) if (v.mrp !== null && v.mrp < v.price) throw invalid(`The MRP cannot be lower than the price${several ? ` (${v.name})` : ""}.`);
  const base = slug(b.title), [{ data: taken }, { data: [profile] }, { data: [store] }, { data: categories }] = await Promise.all([
    query.graph({ entity: "product", fields: ["handle"], filters: { handle: { $like: `${base}%` } } as never }), query.graph({ entity: "shipping_profile", fields: ["id"] }), query.graph({ entity: "store", fields: ["default_sales_channel_id"] }),
    b.category_id ? query.graph({ entity: "product_category", fields: ["id", "parent_category_id"], filters: { id: b.category_id } }) : { data: [] as any[] },
  ]);
  if (b.category_id && !categories[0]) throw invalid("That category no longer exists. Choose another one.");
  const used = new Set((taken as any[]).map((p) => p.handle)); let handle = base; for (let i = 2; used.has(handle); i++) handle = `${base}-${i}`;
  const photos = b.photos.filter((p): p is string => !!p), key = `new-${Date.now().toString(36)}`, name = several ? b.option : "Option", india = new Date(Date.now() + 5.5 * 3_600_000).toISOString().slice(0, 10);
  const { result: [product] } = await createProductsWorkflow(req.scope).run({ input: { products: [{
    title: b.title, handle, description: b.description, status: b.publish ? "published" : "draft", thumbnail: photos[0], images: photos.map((url) => ({ url })), hs_code: b.hsn ?? undefined, shipping_profile_id: profile?.id, sales_channels: [{ id: store.default_sales_channel_id! }],
    // The website needs the main category as well as the one inside it.
    category_ids: categories[0] ? [categories[0].parent_category_id, categories[0].id].filter((x): x is string => !!x) : [],
    metadata: { brand: (await getShop(req.scope)).name, full_name: b.title, listed_on: india, highlights: b.highlights.filter(Boolean), in_the_box: b.in_the_box.filter(Boolean), warranty: b.warranty },
    options: [{ title: name, values: b.variants.map((v) => (several ? v.name : "Default")), is_exclusive: true }],
    variants: b.variants.map((v, i) => ({ title: several ? v.name : "Default", sku: several ? undefined : b.sku ?? undefined, options: { [name]: several ? v.name : "Default" }, manage_inventory: false, allow_backorder: false, variant_rank: i, prices: [{ currency_code: "inr", amount: v.price }], metadata: { key: `${key}-${i + 1}`, mrp: v.mrp, attributes: several ? { [name]: v.name } : {}, image: null, is_default: i === 0 } })),
  }] as never } });
  const at = new Map(product.variants.map((v: any) => [v.title, v.id])), counted = b.variants.filter((v) => v.stock !== null).map((v) => ({ variant_id: at.get(several ? v.name : "Default") as string, quantity: v.stock }));
  let warning = "";
  // The product is saved by now, so a stock problem must not look like nothing was saved.
  if (counted.length) try { await setStock(req.scope, counted); } catch (e) { req.scope.resolve(ContainerRegistrationKeys.LOGGER).error(`Stock not saved for ${product.id}: ${(e as Error).message}`); warning = "The product is saved, but its stock is not. Set it under Inventory."; }
  res.json({ id: product.id, warning });
}
