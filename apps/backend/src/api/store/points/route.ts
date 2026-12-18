import type { AuthenticatedMedusaRequest, MedusaResponse } from "@medusajs/framework/http";
import { z } from "@medusajs/framework/zod";
import { read } from "../../../lib/fields";
import { alone, balance, coming, drop, history, pointRules, use } from "../../../lib/points";

/** A customer's own points. */
export async function GET(req: AuthenticatedMedusaRequest, res: MedusaResponse) {
  const id = req.auth_context.actor_id, rules = await pointRules(), [have, soon, entries] = await Promise.all([balance(req.scope, id), rules && req.query.all ? coming(req.scope, id, rules) : 0, req.query.all ? history(req.scope, id) : []]);
  res.json({ balance: have, coming: soon, entries });
}
const Body = z.object({ cart_id: z.string().max(60), use: z.boolean() });
export async function POST(req: AuthenticatedMedusaRequest, res: MedusaResponse) {
  const b = read(Body, req.body), id = req.auth_context.actor_id;
  res.json(await alone<object>(req.scope, id, async () => (b.use ? use(req.scope, id, b.cart_id) : (await drop(req.scope, id, b.cart_id), { code: null }))));
}
