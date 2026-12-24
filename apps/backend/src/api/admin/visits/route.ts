import type { AuthenticatedMedusaRequest, MedusaResponse } from "@medusajs/framework/http";
import { extras, page } from "../../../lib/extras";
import { visitRules } from "../../../lib/visits";

export async function GET(req: AuthenticatedMedusaRequest, res: MedusaResponse) {
  const { status, q } = req.query as Record<string, string | undefined>, p = page(req.query), s = extras(req.scope), from = new Date(Date.now() - 3_600_000), next = !status || status === "next";
  const where = next ? { status: "booked", starts_at: { $gte: from } } : status === "past" ? { $or: [{ status: ["done", "missed"] }, { status: "booked", starts_at: { $lt: from } }] } : status === "cancelled" ? { status } : {};
  const [l, count] = await s.listAndCountVisits({ ...where, ...(q ? { q: String(q).slice(0, 100) } : {}) } as never, { ...p, order: { starts_at: next ? "ASC" : "DESC" } }), r = await visitRules();
  const fresh = l.filter((v) => !v.seen).map((v) => v.id); if (fresh.length) await s.updateVisits(fresh.map((id) => ({ id, seen: true })));
  res.json({ visits: l.map((v) => ({ ...v, fresh: fresh.includes(v.id) })), count, offset: p.skip, limit: p.take, rules: r });
}
