import type { MedusaContainer } from "@medusajs/framework/types";
import { z } from "@medusajs/framework/zod";
import { getOrderDetailWorkflow, uploadFilesWorkflow } from "@medusajs/medusa/core-flows";
import { extras, isDuplicate, signed } from "./extras";
import { invalid, line, productInfo, words } from "./fields";

export const REVIEW = { product_id: z.string().max(60), rating: z.number().int().min(1, "Choose 1 to 5 stars.").max(5), title: words("the title", 100), body: line("your review", 2000), photos: z.array(z.string().max(1_900_000)).max(3, "Add up to 3 photos.").default([]) };
type Input = { product_id: string; rating: number; title: string; body: string; photos: string[] };
/** The photo's real type, from its first bytes: the name and type sent by a browser prove nothing. */
const kind = (b: Buffer) => (b[0] === 0xff && b[1] === 0xd8 && b[2] === 0xff ? ["jpg", "image/jpeg"] : b.subarray(0, 4).toString("latin1") === "RIFF" && b.subarray(8, 12).toString("latin1") === "WEBP" ? ["webp", "image/webp"] : null);
/** Saves a review, which waits for the shop's approval. The caller has checked that this person received the product. */
export async function addReview(c: MedusaContainer, b: Input, who: { customer_id: string; order_id: string; product_title: string; first?: string | null; last?: string | null }) {
  const s = extras(c), twice = () => invalid("You have already reviewed this product.");
  if ((await s.listReviews({ product_id: b.product_id, customer_id: who.customer_id }, { take: 1 })).length) throw twice();
  const files = b.photos.map((x) => Buffer.from(x, "base64")).map((buf) => { const k = kind(buf); if (!k) throw invalid("Use JPG or WebP photos."); return { filename: `review.${k[0]}`, mimeType: k[1], content: buf.toString("base64"), access: "public" as const }; });
  const photos = files.length ? (await uploadFilesWorkflow(c).run({ input: { files } })).result.map((f) => f.url) : [];
  // Only the first name and an initial are shown in public.
  const name = [who.first?.trim() || "Customer", who.last?.trim() ? `${who.last.trim()[0].toUpperCase()}.` : ""].filter(Boolean).join(" ");
  await s.createReviews({ product_id: b.product_id, product_title: who.product_title, customer_id: who.customer_id, order_id: who.order_id, name, rating: b.rating, title: b.title || null, body: b.body, photos: photos as never }).catch((e) => { throw isDuplicate(e) ? twice() : e; });
}
/** The delivered order behind a link in a review request email. The link works without an account. */
export async function orderToReview(c: MedusaContainer, order: unknown, key: unknown) {
  const id = String(order ?? ""), gone = () => invalid("This link does not work. Open it again from the email.");
  if (!signed("review", id, key)) throw gone();
  const { result } = await getOrderDetailWorkflow(c).run({ input: { order_id: id, fields: ["id", "display_id", "customer_id", "status", "fulfillment_status", "items.*", "shipping_address.first_name", "shipping_address.last_name"] } }).catch(() => { throw gone(); }), o = result as any;
  if (o.status === "canceled" || !["delivered", "partially_delivered"].includes(o.fulfillment_status)) throw gone();
  const customer_id = (o.customer_id ?? o.id) as string, ids = [...new Set((o.items as any[]).map((i) => i.product_id).filter(Boolean))] as string[], [info, had] = await Promise.all([productInfo(c, ids), extras(c).listReviews({ customer_id, product_id: ids }, { take: 100 })]);
  return { id: o.id as string, number: o.display_id as number, customer_id, first: (o.shipping_address?.first_name ?? "") as string, last: (o.shipping_address?.last_name ?? "") as string, products: ids.filter((x) => info.get(x)?.status === "published").map((x) => ({ id: x, title: info.get(x)!.title, thumbnail: info.get(x)!.thumbnail, done: had.some((r) => r.product_id === x) })) };
}
