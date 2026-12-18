import { getCatalogue } from "@/lib/catalogue";
import type { QuoteProduct } from "@/lib/types";

/** Products with their options for the quote list, by page name (handle) or by Medusa's variant id. */
export async function GET(req: Request) {
  const g = new URL(req.url).searchParams, ids = (g.get("ids") ?? "").split(",").filter(Boolean).slice(0, 50), { products } = await getCatalogue();
  return Response.json(ids.flatMap((id): QuoteProduct[] => {
    const p = products.find((x) => x.handle === id || x.variants.some((v) => v.id === id)); if (!p) return [];
    const exact = p.variants.some((v) => v.id === id);
    return [{ variantId: exact ? id : p.variantId, handle: p.handle, name: p.name, image: p.image, options: p.variants.map((v) => ({ id: v.id, label: Object.values(v.attrs).join(", "), price: v.price })) }];
  }));
}
