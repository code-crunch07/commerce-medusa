import type { AuthenticatedMedusaRequest, MedusaResponse } from "@medusajs/framework/http";
import { extras } from "../../../lib/extras";

/** Newsletter addresses and people waiting for stock. */
export async function GET(req: AuthenticatedMedusaRequest, res: MedusaResponse) {
  const s = extras(req.scope);
  const [[subscribers, total], [, confirmed], [alerts, waiting]] = await Promise.all([s.listAndCountSubscribers({}, { take: 5000, order: { created_at: "DESC" } }), s.listAndCountSubscribers({ status: "confirmed" }, { take: 1 }), s.listAndCountStockAlerts({ sent_at: null } as never, { take: 5000 })]);
  const by = new Map<string, { title: string; option: string; count: number }>();
  for (const a of alerts) { const x = by.get(a.variant_id) ?? { title: a.product_title, option: a.option, count: 0 }; x.count++; by.set(a.variant_id, x); }
  res.json({ total, confirmed, waiting, subscribers: subscribers.map((x) => ({ id: x.id, email: x.email, status: x.status, created_at: x.created_at })), alerts: [...by.values()].sort((a, b) => b.count - a.count) });
}
