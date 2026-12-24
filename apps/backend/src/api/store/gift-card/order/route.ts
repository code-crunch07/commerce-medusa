import type { MedusaRequest, MedusaResponse } from "@medusajs/framework/http";
import { cardsOf } from "../../../../lib/gift-cards";

/** The gift cards bought in an order. */
export async function POST(req: MedusaRequest, res: MedusaResponse) { const id = String((req.body as { order_id?: unknown })?.order_id ?? "").slice(0, 60); res.json({ cards: id ? await cardsOf(req.scope, id) : [] }); }
