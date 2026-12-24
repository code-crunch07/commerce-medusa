import type { MedusaRequest, MedusaResponse } from "@medusajs/framework/http";
import { read } from "../../../../lib/fields";
import { buyCard, CardBody } from "../../../../lib/gift-cards";

export async function POST(req: MedusaRequest, res: MedusaResponse) { await buyCard(req.scope, read(CardBody, req.body)); res.json({ added: true }); }
