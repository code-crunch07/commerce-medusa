import type { MedusaStoreRequest, MedusaResponse } from "@medusajs/framework/http";
import { ContainerRegistrationKeys, getVariantAvailability, QueryContext } from "@medusajs/framework/utils";
import { getShop } from "../../../lib/menus";
import { storeUrl } from "../../../lib/emails";
import { integration } from "../../../lib/integrations";

const esc = (s: unknown) => String(s ?? "").replace(/[\u0000-\u0008\u000b\u000c\u000e-\u001f]/g, "").replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");
const plain = (s: unknown) => String(s ?? "").replace(/<[^>]*>/g, " ").replace(/&nbsp;/g, " ").replace(/\s+/g, " ").trim();
const tag = (k: string, v: unknown) => (v === undefined || v === null || v === "" ? "" : `<${k}>${esc(v)}</${k}>`);
const money = (n: number) => `${n.toFixed(2)} INR`;
/** Every published product option for Google Merchant Center, in Google's RSS format. 404 while switched off. */
export async function GET(req: MedusaStoreRequest, res: MedusaResponse) {
  const v = await integration("merchant");
  if (!v) return void res.status(404).json({ message: "Not found." });
  const query = req.scope.resolve(ContainerRegistrationKeys.QUERY), channel = req.publishable_key_context?.sales_channel_ids?.[0], { data: [region] } = await query.graph({ entity: "region", fields: ["id"], filters: { currency_code: "inr" } }), { name } = await getShop(req.scope), site = storeUrl(), items: string[] = [];
  for (let skip = 0; ; skip += 100) {
    const { data } = await query.graph({ entity: "product", fields: ["id", "title", "subtitle", "description", "handle", "thumbnail", "images.url", "categories.name", "type.value", "metadata", "variants.id", "variants.title", "variants.sku", "variants.barcode", "variants.ean", "variants.upc", "variants.calculated_price.*", "variants.options.value", "variants.options.option.title"],
      filters: { status: "published", ...(channel ? { sales_channels: { id: channel } } : {}) } as never, pagination: { skip, take: 100, order: { created_at: "ASC" } }, context: { variants: { calculated_price: QueryContext({ region_id: region?.id, currency_code: "inr" }) } } });
    const list = data as any[]; if (!list.length) break;
    const stock = channel ? await getVariantAvailability(query as never, { variant_ids: list.flatMap((p) => p.variants.map((x: any) => x.id)), sales_channel_id: channel }) : {};
    for (const p of list) {
      const images = [p.thumbnail, ...(p.images ?? []).map((i: any) => i.url)].filter(Boolean).filter((x, i, a) => a.indexOf(x) === i), many = p.variants.length > 1, about = plain(p.description) || plain(p.subtitle) || p.title;
      for (const x of p.variants) {
        const cp = x.calculated_price, now = Number(cp?.calculated_amount), was = Number(cp?.original_amount); if (!(now > 0) || !images.length) continue;
        const left = (stock as any)[x.id]?.availability, gtin = [x.barcode, x.ean, x.upc].find((g) => /^\d{8,14}$/.test(String(g ?? ""))), opts = (x.options ?? []).map((o: any) => o.value).filter(Boolean).join(", ");
        items.push(`<item>${tag("g:id", x.sku || x.id)}${many ? tag("g:item_group_id", p.id) : ""}${tag("g:title", (many && opts ? `${p.title}, ${opts}` : p.title).slice(0, 150))}${tag("g:description", about.slice(0, 5000))}${tag("g:link", `${site}/products/${encodeURIComponent(p.handle)}`)}${tag("g:image_link", images[0])}${images.slice(1, 10).map((i) => tag("g:additional_image_link", i)).join("")}`
          + `${tag("g:availability", left === undefined || left === null || left > 0 ? "in_stock" : "out_of_stock")}${tag("g:price", money(was > now ? was : now))}${was > now ? tag("g:sale_price", money(now)) : ""}${tag("g:brand", p.metadata?.brand || v.brand || name)}${gtin ? tag("g:gtin", gtin) : x.sku ? tag("g:mpn", x.sku) : tag("g:identifier_exists", "no")}${tag("g:condition", "new")}${tag("g:product_type", p.categories?.[0]?.name || p.type?.value)}</item>`);
      }
    }
    if (list.length < 100) break;
  }
  res.set("content-type", "application/xml; charset=utf-8").set("cache-control", "public, max-age=3600").send(`<?xml version="1.0" encoding="UTF-8"?>\n<rss version="2.0" xmlns:g="http://base.google.com/ns/1.0"><channel><title>${esc(name)}</title><link>${esc(site)}</link><description>${esc(name)} products</description>\n${items.join("\n")}\n</channel></rss>`);
}
