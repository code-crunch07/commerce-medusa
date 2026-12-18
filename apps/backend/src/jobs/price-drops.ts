import type { MedusaContainer } from "@medusajs/framework/types";
import { ContainerRegistrationKeys, QueryContext } from "@medusajs/framework/utils";
import { priceDropEmail } from "../lib/emails";
import { extras, isDuplicate, sign } from "../lib/extras";
import { integration } from "../lib/integrations";
import { emailsOn, sendEmail } from "../lib/send-email";
import { storeUrl } from "../lib/emails";

const DAY = 86_400_000;
/** Lowest price a customer can pay for each product now. The website saves a product by its original id when it has one, so both are understood. */
async function prices(c: MedusaContainer, ids: string[]) {
  const query = c.resolve(ContainerRegistrationKeys.QUERY), alias = new Map<string, string>(), { data: [region] } = await query.graph({ entity: "region", fields: ["id"], filters: { currency_code: "inr" } }), out = new Map<string, { title: string; handle: string; price: number }>();
  if (!region) return { out, alias };
  for (let i = 0; i < ids.length; i += 200) {
    const { data } = await query.graph({ entity: "product", fields: ["id", "external_id", "title", "handle", "status", "variants.calculated_price.*"], filters: { $or: [{ id: ids.slice(i, i + 200) }, { external_id: ids.slice(i, i + 200) }] } as never, context: { variants: { calculated_price: QueryContext({ region_id: region.id, currency_code: "inr" }) } } });
    for (const p of data as any[]) { alias.set(p.id, p.id); if (p.external_id) alias.set(p.external_id, p.id); const l = (p.variants ?? []).map((v: any) => Number(v.calculated_price?.calculated_amount)).filter((n: number) => n > 0); if (p.status === "published" && l.length) out.set(p.id, { title: p.title, handle: p.handle, price: Math.min(...l) }); }
  }
  return { out, alias };
}
/** Remembers the price of every wishlisted product, and emails customers once when one gets cheaper. */
export default async function priceDrops(container: MedusaContainer) {
  const s = extras(container), query = container.resolve(ContainerRegistrationKeys.QUERY), v = await integration("price_drop"), send = !!v && (await emailsOn()), hour = new Date(Date.now() + 5.5 * 3_600_000).getUTCHours();
  const { data: people } = await query.graph({ entity: "customer", fields: ["id", "email", "first_name", "has_account", "metadata"], filters: { has_account: true } as never });
  const lists = (people as any[]).map((c) => ({ ...c, wish: (Array.isArray(c.metadata?.wishlist) ? c.metadata.wishlist : []).filter((x: unknown) => typeof x === "string").slice(0, 200) as string[] })).filter((c) => c.wish.length);
  const asked = [...new Set(lists.flatMap((c) => c.wish))], { out: now, alias } = await prices(container, asked), ids = [...now.keys()], before = new Map((ids.length ? await s.listProductPrices({ product_id: ids }, { take: ids.length }) : []).map((r) => [r.product_id, r]));
  const drop = 1 - Number(v?.drop ?? 5) / 100, cheaper = new Map([...now].filter(([id, p]) => { const b = before.get(id); return b && p.price <= b.price * drop + 1e-6; }).map(([id, p]) => [id, { ...p, was: before.get(id)!.price }]));
  // Emails go out in the daytime. Prices are only remembered once the drop has been told, so an evening sale is still sent the next morning.
  const tell = send && hour >= 10 && hour < 20;
  if (tell) for (const c of lists) {
    if (c.metadata?.price_alerts === "off" || !c.email) continue;
    const today = await s.listPriceAlerts({ customer_id: c.id, created_at: { $gt: new Date(Date.now() - DAY) } } as never, { take: 1 }); if (today.length) continue;
    const items = []; for (const id of new Set(c.wish.map((w: string) => alias.get(w)).filter(Boolean) as string[])) { const p = cheaper.get(id); if (!p) continue; try { await s.createPriceAlerts({ key: `${c.id}:${id}:${p.price}`, customer_id: c.id, product_id: id, price: p.price }); items.push(p); } catch (e) { if (!isDuplicate(e)) throw e; } }
    if (items.length) await sendEmail(container, { to: c.email, template: "price-drop", key: `price-drop-${c.id}-${items.map((i) => i.handle).join(",").slice(0, 200)}-${Date.now()}`, resource: c.id, email: priceDropEmail({ first: c.first_name ?? "", stop: `${storeUrl()}/newsletter?stop=price&id=${c.id}&key=${sign("price-stop", c.id)}`, items: items.map((i) => ({ name: i.title, handle: i.handle, was: i.was, now: i.price })) }) });
  }
  for (const [product_id, p] of now) {
    const b = before.get(product_id);
    if (!b) await s.createProductPrices({ product_id, price: p.price }).catch((e) => { if (!isDuplicate(e)) throw e; });
    // A drop waits here until it could be told. Rises and small changes are remembered at once.
    else if (b.price !== p.price && (tell || !cheaper.has(product_id) || !send)) await s.updateProductPrices({ id: b.id, price: p.price });
  }
}
export const config = { name: "price-drops", schedule: "10 * * * *" };
