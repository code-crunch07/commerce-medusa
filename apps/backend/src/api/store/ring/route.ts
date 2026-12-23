import type { MedusaRequest, MedusaResponse } from "@medusajs/framework/http";
import { z } from "@medusajs/framework/zod";
import { read } from "../../../lib/fields";
import { quoteRing } from "../../../lib/ring";
import { addRingToCartWorkflow } from "../../../workflows/add-ring-to-cart";

const code = z.string().max(120);
/** The price and details of a ring design. */
export async function GET(req: MedusaRequest, res: MedusaResponse) { res.json({ quote: await quoteRing(read(z.object({ ring: code }), req.query).ring) }); }

/** Puts the ring in a cart. */
export async function POST(req: MedusaRequest, res: MedusaResponse) {
  const { cart_id, ring } = read(z.object({ cart_id: z.string().regex(/^cart_[A-Za-z0-9]{20,40}$/), ring: code }), req.body);
  const { result } = await addRingToCartWorkflow(req.scope).run({ input: { cart_id, ring } });
  res.json({ quote: result });
}
