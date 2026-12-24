import type { MedusaRequest, MedusaResponse } from "@medusajs/framework/http";
import { z } from "@medusajs/framework/zod";
import { read } from "../../../lib/fields";
import { dropCard, useCard } from "../../../lib/gift-cards";

const Body = z.object({ cart_id: z.string().regex(/^cart_[A-Za-z0-9]{20,40}$/), action: z.enum(["use", "drop", "pay"]), code: z.string().max(40).optional() });
/** Pays with a gift card. "pay" comes right before the payment: it works out the amount again and holds it. */
export async function POST(req: MedusaRequest, res: MedusaResponse) {
  const b = read(Body, req.body);
  if (b.action === "drop") await dropCard(req.scope, b.cart_id);
  res.json({ used: b.action === "drop" ? null : await useCard(req.scope, b.cart_id, b.action === "use" ? b.code || "-" : null, b.action === "pay") });
}
