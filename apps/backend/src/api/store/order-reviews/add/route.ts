import type { MedusaRequest, MedusaResponse } from "@medusajs/framework/http";
import { z } from "@medusajs/framework/zod";
import { invalid, read } from "../../../../lib/fields";
import { addReview, orderToReview, REVIEW } from "../../../../lib/shop-reviews";

const Body = z.object({ order: z.string().max(60), key: z.string().max(60), ...REVIEW });
export async function POST(req: MedusaRequest, res: MedusaResponse) {
  const b = read(Body, req.body), o = await orderToReview(req.scope, b.order, b.key), p = o.products.find((x) => x.id === b.product_id);
  if (!p) throw invalid("This product is not in your order.");
  await addReview(req.scope, b, { customer_id: o.customer_id, order_id: o.id, product_title: p.title, first: o.first, last: o.last });
  res.status(201).json({ saved: true });
}
