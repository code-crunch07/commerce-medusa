import { ProductStatus } from "@medusajs/framework/utils";
import { createStep, createWorkflow, StepResponse, transform, when, WorkflowResponse } from "@medusajs/framework/workflows-sdk";
import { addToCartWorkflow, createProductsWorkflow, useQueryGraphStep } from "@medusajs/medusa/core-flows";
import { quoteRing } from "../lib/ring";

/** The hidden product behind every ring that a customer designs. */
export const RING_PRODUCT = "CUSTOM-RING";
const quoteRingStep = createStep("quote-ring", async (code: string) => new StepResponse(await quoteRing(code)));

/** Adds a ring from the ring builder to a cart, at the price worked out by the shop. The first ring also makes the hidden product it belongs to. */
export const addRingToCartWorkflow = createWorkflow("add-ring-to-cart", (input: { cart_id: string; ring: string }) => {
  const quote = quoteRingStep(input.ring);
  const { data: found } = useQueryGraphStep({ entity: "product", fields: ["id", "variants.id"], filters: { external_id: RING_PRODUCT } }).config({ name: "find-ring-product" });
  const made = when({ found }, ({ found }) => !found.length).then(() => {
    const { data: profiles } = useQueryGraphStep({ entity: "shipping_profile", fields: ["id"] }).config({ name: "find-shipping-profile" });
    // It must be published to be sold. The website leaves it out of its lists, and without a price it can only be bought through this workflow.
    return createProductsWorkflow.runAsStep({ input: transform({ profiles }, ({ profiles }) => ({ products: [{
      title: "Custom ring", handle: "custom-ring", external_id: RING_PRODUCT, status: ProductStatus.PUBLISHED, shipping_profile_id: profiles[0]?.id, hs_code: "7113",
      description: "Used by the ring builder. Each ring a customer designs is sold under this product, with its own price and details on the order. Do not delete it.",
      options: [{ title: "Design", values: ["Made to order"] }], variants: [{ title: "Made to order", options: { Design: "Made to order" }, manage_inventory: false, prices: [] }],
    }] })) });
  });
  const items = transform({ quote, found, made }, ({ quote, found, made }) => {
    const variant = (found[0] ?? made?.[0])?.variants?.[0];
    return [{ variant_id: variant!.id, quantity: 1, unit_price: quote.price, is_tax_inclusive: true, product_description: quote.text, title: quote.title, product_title: quote.title, variant_title: quote.text, metadata: { ring: quote.ring, ring_grams: quote.grams, ring_small_diamonds: quote.small } }];
  });
  addToCartWorkflow.runAsStep({ input: { cart_id: input.cart_id, items } });
  return new WorkflowResponse(quote);
});
