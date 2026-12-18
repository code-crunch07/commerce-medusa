import type { MedusaContainer } from "@medusajs/framework/types";
import { ContainerRegistrationKeys, MedusaError } from "@medusajs/framework/utils";

/** Hand-picked groups of products with their own page on the website. The description and visibility are kept in metadata, as Medusa has no fields for them. */
export async function collections(c: MedusaContainer, id?: string) {
  const { data } = await c.resolve(ContainerRegistrationKeys.QUERY).graph({ entity: "product_collection", fields: ["id", "title", "handle", "metadata", "created_at", "products.id", "products.thumbnail"], ...(id ? { filters: { id } } : {}) });
  return (data as any[]).sort((a, b) => +new Date(b.created_at) - +new Date(a.created_at)).map((x) => { const l = (x.products ?? []).filter(Boolean); return { id: x.id as string, name: x.title as string, handle: x.handle as string, about: String(x.metadata?.about ?? ""), visible: !x.metadata?.hidden, products: l.length as number, photos: l.map((p: any) => p.thumbnail).filter(Boolean).slice(0, 3) as string[], metadata: (x.metadata ?? {}) as Record<string, unknown> }; });
}
export async function collection(c: MedusaContainer, id: string) { const [x] = await collections(c, id); if (!x) throw new MedusaError(MedusaError.Types.NOT_FOUND, "This collection no longer exists."); return x; }
