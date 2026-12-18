import type { AuthenticatedMedusaRequest, MedusaRequest, MedusaResponse } from "@medusajs/framework/http";
import { ContainerRegistrationKeys } from "@medusajs/framework/utils";
import { z } from "@medusajs/framework/zod";
import { extras, page } from "../../../lib/extras";
import { invalid, read } from "../../../lib/fields";
import { bought } from "../../../lib/bought";
import { addReview, REVIEW } from "../../../lib/shop-reviews";

/** Approved reviews of one product. */
export async function GET(req: MedusaRequest, res: MedusaResponse) {
  const [l, count] = await extras(req.scope).listAndCountReviews({ status: "approved", product_id: String(req.query.product_id ?? "") }, { ...page(req.query), order: { created_at: "DESC" } });
  res.json({ count, reviews: l.map((r) => ({ id: r.id, name: r.name, rating: r.rating, title: r.title, body: r.body, photos: r.photos ?? [], reply: r.reply, created_at: r.created_at })) });
}

const Body = z.object(REVIEW);
export async function POST(req: AuthenticatedMedusaRequest, res: MedusaResponse) {
  const b = read(Body, req.body), customer_id = req.auth_context.actor_id, order = (await bought(req.scope, customer_id)).get(b.product_id);
  if (!order) throw invalid("You can review this product once your order has been delivered.");
  const { data: [c] } = await req.scope.resolve(ContainerRegistrationKeys.QUERY).graph({ entity: "customer", fields: ["first_name", "last_name"], filters: { id: customer_id } });
  await addReview(req.scope, b, { customer_id, order_id: order.id, product_title: order.title, first: c?.first_name, last: c?.last_name });
  res.status(201).json({ saved: true });
}
