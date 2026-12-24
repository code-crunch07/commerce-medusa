import type { MedusaRequest, MedusaResponse } from "@medusajs/framework/http";
import { lookUp } from "../../../../lib/gift-cards";

/** What is left on a gift card. */
export async function POST(req: MedusaRequest, res: MedusaResponse) { res.json(await lookUp(req.scope, (req.body as { code?: unknown })?.code)); }
