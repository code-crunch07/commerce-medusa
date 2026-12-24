import type { MedusaContainer } from "@medusajs/framework/types";
import { ContainerRegistrationKeys } from "@medusajs/framework/utils";
import { z } from "@medusajs/framework/zod";
import { addToCartWorkflow, deleteLineItemsWorkflow } from "@medusajs/medusa/core-flows";
import { invalid, text, words } from "./fields";
import { integration } from "./integrations";

/* Gift wrap and the personal note are one extra line on the order, so the price, GST, invoice and packing list all include it by themselves. */
/** Anyone can put labels on a product line through the public cart. Our own gift lines have no product behind them, so only those count. */
export const isGiftCard = (i: any): boolean => !!i?.metadata?.gift_card && !i.variant_id;
export const isGift = (i: any): boolean => !!i?.metadata?.gift && !i.variant_id;
export const giftRules = async () => { const v = await integration("gift_wrap"); return v && { price: Number(v.price) }; };
export const GiftBody = z.object({ cart_id: z.string().regex(/^cart_[A-Za-z0-9]{20,40}$/), wrap: z.boolean(), from: words("the name", 60), message: text("the note", 300) });
/** Saves the gift choices of a cart. No wrap and no note takes the line away. */
export async function setGift(c: MedusaContainer, { cart_id, wrap, from, message }: z.output<typeof GiftBody>) {
  const { data: [x] } = await c.resolve(ContainerRegistrationKeys.QUERY).graph({ entity: "cart", fields: ["id", "completed_at", "items.id", "items.variant_id", "items.metadata"], filters: { id: cart_id } }) as { data: any[] };
  if (!x || x.completed_at) throw invalid("This cart is no longer open. Reload the page.");
  const old = (x.items as any[]).filter(isGift).map((i) => i.id), want = wrap || !!message, rules = await giftRules();
  if (want && !rules) throw invalid("Gift wrap is not available right now.");
  if (want && !(x.items as any[]).some((i) => !isGift(i) && !isGiftCard(i))) throw invalid("Add a product to your cart first.");
  if (old.length) await deleteLineItemsWorkflow(c).run({ input: { cart_id, ids: old } });
  if (!want) return;
  const title = wrap ? (message ? "Gift wrap and note" : "Gift wrap") : "Gift note";
  await addToCartWorkflow(c).run({ input: { cart_id, items: [{ title, product_title: title, variant_title: "", quantity: 1, unit_price: wrap ? rules!.price : 0, is_tax_inclusive: true, is_discountable: false, requires_shipping: false, metadata: { gift: { wrap, from, message } } }] } });
}
