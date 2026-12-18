import type { AuthenticatedMedusaRequest, MedusaResponse } from "@medusajs/framework/http";
import { ContainerRegistrationKeys } from "@medusajs/framework/utils";
import { extras } from "../../../lib/extras";
import { pointRules } from "../../../lib/points";

const LIMIT = 20;
/** Customers with points, highest first, and the totals of the whole shop. */
export async function GET(req: AuthenticatedMedusaRequest, res: MedusaResponse) {
  const { q = "", status = "", offset = "0" } = req.query as Record<string, string>, skip = Math.max(0, Math.floor(Number(offset)) || 0), term = String(q).trim().slice(0, 100), s = extras(req.scope), query = req.scope.resolve(ContainerRegistrationKeys.QUERY);
  const [all, totals, rules] = await Promise.all([s.balances(), s.pointTotals(), pointRules()]), least = status === "ready" ? rules?.min ?? 1 : -Infinity;
  const people = async (ids: string[], more: object = {}) => new Map(ids.length ? (await query.graph({ entity: "customer", fields: ["id", "first_name", "last_name", "email"], filters: { id: ids, ...more } as never })).data.map((c: any) => [c.id, c]) : []);
  let rows = all.filter((x) => x.points >= least);
  if (term) { const found = await people(rows.map((x) => x.customer_id), { q: term }); rows = rows.filter((x) => found.has(x.customer_id)); }
  const here = rows.slice(skip, skip + LIMIT), who = await people(here.map((x) => x.customer_id));
  res.json({ rules, held: all.reduce((n, x) => n + x.points, 0), given: (totals.earn ?? 0) + (totals.gift ?? 0), used: -((totals.use ?? 0) + (totals.back ?? 0)), count: rows.length, offset: skip, limit: LIMIT,
    points: here.map((x) => { const c = who.get(x.customer_id) as any; return { id: x.customer_id, points: x.points, name: [c?.first_name, c?.last_name].filter(Boolean).join(" "), email: c?.email ?? "Deleted customer" }; }) });
}
