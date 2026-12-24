import type { MedusaRequest, MedusaResponse } from "@medusajs/framework/http";
import { read } from "../../../lib/fields";
import { GiftBody, setGift } from "../../../lib/gift";

export async function POST(req: MedusaRequest, res: MedusaResponse) { await setGift(req.scope, read(GiftBody, req.body)); res.json({ saved: true }); }
