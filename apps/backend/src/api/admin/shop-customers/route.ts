import type { AuthenticatedMedusaRequest, MedusaResponse } from "@medusajs/framework/http";
import { ContainerRegistrationKeys } from "@medusajs/framework/utils";
import { ordersOf, summary } from "../../../lib/shop-customers";

const LIMIT = 20;
const FIELDS = ["id", "first_name", "last_name", "email", "phone", "company_name", "metadata", "has_account", "created_at"];
export async function GET(req: AuthenticatedMedusaRequest, res: MedusaResponse) {
  const { status = "", q = "", offset = "0" } = req.query as Record<string, string>, skip = Math.max(0, Math.floor(Number(offset)) || 0), term = String(q).trim().slice(0, 100), query = req.scope.resolve(ContainerRegistrationKeys.QUERY);
  const filters: Record<string, unknown> = { ...(term ? { q: term } : {}), ...(status === "account" ? { has_account: true } : status === "guest" ? { has_account: false } : {}) };
  if (status === "repeat") {
    const { data } = await query.graph({ entity: "order", fields: ["id", "customer_id", "payment_collections.payments.provider_id"], filters: { status: { $ne: "canceled" }, is_draft_order: false } as never }), n = new Map<string, number>();
    for (const o of data as any[]) if (o.customer_id && !(o.payment_collections ?? []).some((c: any) => (c?.payments ?? []).some((p: any) => p?.provider_id === "pp_system_default"))) n.set(o.customer_id, (n.get(o.customer_id) ?? 0) + 1);
    filters.id = [...n].filter(([, k]) => k > 1).map(([id]) => id);
    if (!(filters.id as string[]).length) return void res.json({ count: 0, offset: skip, limit: LIMIT, customers: [] });
  }
  const { data, metadata } = await query.graph({ entity: "customer", fields: FIELDS, filters: filters as never, pagination: { skip, take: LIMIT, order: { created_at: "DESC", id: "ASC" } } });
  const by = await ordersOf(req.scope, data.map((c: any) => c.id));
  res.json({ count: metadata?.count ?? data.length, offset: skip, limit: LIMIT, customers: data.map((c: any) => summary(c, by.get(c.id) ?? [])) });
}
