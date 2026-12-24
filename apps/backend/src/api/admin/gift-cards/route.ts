import { randomUUID } from "crypto";
import type { AuthenticatedMedusaRequest, MedusaResponse } from "@medusajs/framework/http";
import { extras, page } from "../../../lib/extras";
import { read } from "../../../lib/fields";
import { balances, cardRules, makeCard, NewCard, sendCard } from "../../../lib/gift-cards";
import { emailsOn } from "../../../lib/send-email";

export async function GET(req: AuthenticatedMedusaRequest, res: MedusaResponse) {
  const { status, q } = req.query as Record<string, string | undefined>, p = page(req.query), s = extras(req.scope), now = new Date();
  const where = status === "stopped" ? { $or: [{ blocked: true }, { expires_at: { $lt: now } }] } : status === "all" ? {} : { blocked: false, $or: [{ expires_at: null }, { expires_at: { $gte: now } }] };
  const [l, count] = await s.listAndCountGiftCards({ ...where, ...(q ? { q: String(q).trim().slice(0, 100) } : {}) } as never, { ...p, order: { created_at: "DESC" } }), left = await balances(req.scope, l.map((k) => k.id));
  const live = await s.listGiftCards({ blocked: false, test: false, $or: [{ expires_at: null }, { expires_at: { $gte: now } }] } as never, { take: 100_000, select: ["id"] }), owed = [...(await balances(req.scope, live.map((k) => k.id))).values()].reduce((n, b) => n + b.left, 0);
  res.json({ cards: l.map((k) => ({ ...k, left: left.get(k.id)!.left })), count, offset: p.skip, limit: p.take, rules: await cardRules(), owed: Math.round(owed * 100) / 100, live: live.length, emails: await emailsOn() });
}
/** A card given by the shop, for example to say sorry. */
export async function POST(req: AuthenticatedMedusaRequest, res: MedusaResponse) {
  const b = read(NewCard, req.body), k = await makeCard(req.scope, { ...b, from_name: "", key: `shop:${randomUUID()}`, by: req.auth_context.actor_id });
  res.status(201).json({ id: k.id, emailed: await sendCard(req.scope, k.id).catch(() => false) && (await emailsOn()) });
}
