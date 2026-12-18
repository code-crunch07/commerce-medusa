import type { AuthenticatedMedusaRequest, MedusaResponse } from "@medusajs/framework/http";
import { read } from "../../../../../lib/fields";
import { move, PICK, productsIn } from "../../../../../lib/shop-categories";

export async function GET(req: AuthenticatedMedusaRequest, res: MedusaResponse) { res.json(await productsIn(req.scope, { categories: { id: req.params.id } }, req.query)); }
export async function POST(req: AuthenticatedMedusaRequest, res: MedusaResponse) { const b = read(PICK, req.body); await move(req.scope, req.params.id, b.add, b.remove); res.json({ ok: true }); }
