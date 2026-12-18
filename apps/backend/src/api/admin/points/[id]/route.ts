import { randomUUID } from "crypto";
import type { AuthenticatedMedusaRequest, MedusaResponse } from "@medusajs/framework/http";
import { ContainerRegistrationKeys, MedusaError } from "@medusajs/framework/utils";
import { z } from "@medusajs/framework/zod";
import { extras } from "../../../../lib/extras";
import { invalid, line, read } from "../../../../lib/fields";
import { alone, balance, coming, history, pointRules } from "../../../../lib/points";

export async function GET(req: AuthenticatedMedusaRequest, res: MedusaResponse) {
  const id = req.params.id, rules = await pointRules(), [have, soon, entries] = await Promise.all([balance(req.scope, id), rules ? coming(req.scope, id, rules) : 0, history(req.scope, id)]);
  res.json({ on: !!rules, balance: have, coming: soon, entries });
}
const Body = z.object({ points: z.number({ message: "Enter a whole number of points." }).int("Enter a whole number of points.").min(-100_000, "That is too many points.").max(100_000, "That is too many points.").refine((n) => n !== 0, "Enter a whole number of points."), note: line("a reason", 120) });
/** Adds or takes away points by hand. The customer sees the reason. */
export async function POST(req: AuthenticatedMedusaRequest, res: MedusaResponse) {
  const b = read(Body, req.body), id = req.params.id, { data: [c] } = await req.scope.resolve(ContainerRegistrationKeys.QUERY).graph({ entity: "customer", fields: ["id", "has_account"], filters: { id } });
  if (!c) throw new MedusaError(MedusaError.Types.NOT_FOUND, "No such customer.");
  if (!c.has_account) throw invalid("Only customers with an account can have points.");
  await alone(req.scope, id, async () => {
    const have = await balance(req.scope, id); if (have + b.points < 0 && b.points < 0) throw invalid(`This customer has ${have} points. You cannot take away more.`);
    await extras(req.scope).createPointsEntries({ customer_id: id, kind: "gift", points: b.points, key: `gift:${randomUUID()}`, note: b.note, by: req.auth_context.actor_id });
  });
  res.json({ balance: await balance(req.scope, id) });
}
