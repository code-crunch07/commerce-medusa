import type { MedusaRequest, MedusaResponse } from "@medusajs/framework/http";
import { ContainerRegistrationKeys, MedusaError, Modules } from "@medusajs/framework/utils";
import { z } from "@medusajs/framework/zod";
import { option } from "../../../lib/order-text";
import { QUOTE, type QuoteItem } from "../../../modules/quote";
import type QuoteService from "../../../modules/quote/service";

const line = (max: number) => z.string().trim().min(1).max(max).transform((s) => s.replace(/\s+/g, " "));
const Body = z.object({
  name: line(120), company: line(160), email: z.string().trim().toLowerCase().max(200).regex(/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/),
  phone: z.string().regex(/^[6-9]\d{9}$/), pincode: z.string().regex(/^[1-9]\d{5}$/),
  gstin: z.string().trim().toUpperCase().regex(/^\d{2}[A-Z]{5}\d{4}[A-Z][A-Z\d]Z[A-Z\d]$/).or(z.literal("")).optional(), message: z.string().trim().max(2000).optional(),
  items: z.array(z.object({ variant_id: z.string().max(60), quantity: z.number().int().min(1).max(99999) })).max(50),
  /** Hidden from people. Only robots fill it in. */
  website: z.string().max(200).optional(),
});

export async function POST(req: MedusaRequest, res: MedusaResponse) {
  const parsed = Body.safeParse(req.body), bad = (m: string) => new MedusaError(MedusaError.Types.INVALID_DATA, m);
  if (!parsed.success) throw bad("Check these details: " + [...new Set(parsed.error.issues.map((i) => i.path[0]))].join(", "));
  const { website, items: asked, ...b } = parsed.data;
  if (!asked.length && !b.message) throw bad("Add a product or describe what you need.");
  if (website) return void res.status(201).json({ quote: { number: 0 } });

  const want = new Map<string, number>();
  for (const i of asked) want.set(i.variant_id, Math.min(99999, (want.get(i.variant_id) ?? 0) + i.quantity));
  // Names and prices come from our own catalogue, never from the browser.
  const { data } = want.size ? await req.scope.resolve(ContainerRegistrationKeys.QUERY).graph({
    entity: "variant", filters: { id: [...want.keys()] }, fields: ["id", "title", "sku", "prices.amount", "prices.currency_code", "product.id", "product.title", "product.handle", "product.status", "product.thumbnail"],
  }) : { data: [] as any[] };
  const items = [...want].map(([id, quantity]): QuoteItem | null => {
    const v = data.find((x: any) => x.id === id) as any;
    if (v?.product?.status !== "published") return null;
    const price = (v.prices ?? []).find((p: any) => p?.currency_code === "inr")?.amount;
    return { variant_id: id, product_id: v.product.id, handle: v.product.handle, title: v.product.title, option: option({ variant_title: v.title }), sku: v.sku ?? "", thumbnail: v.product.thumbnail, quantity, price: price == null ? null : Number(price) };
  });
  if (items.some((i) => !i)) throw new MedusaError(MedusaError.Types.NOT_FOUND, "A product on your list is no longer sold. Remove it and try again.");

  const quote = await req.scope.resolve<QuoteService>(QUOTE).createQuoteRequests({ ...b, gstin: b.gstin || null, message: b.message || null, items: items as unknown as Record<string, unknown> });
  await req.scope.resolve(Modules.EVENT_BUS).emit({ name: "quote.requested", data: { id: quote.id } });
  res.status(201).json({ quote: { number: quote.number } });
}
