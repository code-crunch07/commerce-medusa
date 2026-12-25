import type { AuthenticatedMedusaRequest, MedusaResponse } from "@medusajs/framework/http";
import { ContainerRegistrationKeys } from "@medusajs/framework/utils";
import { helperRules, spending } from "../../../lib/assistant";
import { extras, page } from "../../../lib/extras";
import { integration } from "../../../lib/integrations";
import { numberOf, reachable } from "../../../lib/whatsapp";

/** Chats with the shopping helper, and what it has cost. */
export async function GET(req: AuthenticatedMedusaRequest, res: MedusaResponse) {
  const { status, q } = req.query as Record<string, string | undefined>, p = page(req.query);
  const [l, count] = await extras(req.scope).listAndCountShopChats({ ...(status === "cart" ? { cart_id: { $ne: null } } : status === "person" ? { person: { $ne: null }, heard_at: { $gt: new Date(Date.now() - 86_400_000) } } : status === "whatsapp" ? { visitor: { $ne: null } } : {}), ...(q ? { q: String(q).slice(0, 100) } : {}) } as never, { ...p, order: { created_at: "DESC" } }), ids = l.map((x) => x.cart_id).filter((x): x is string => !!x);
  const { data } = ids.length ? await req.scope.resolve(ContainerRegistrationKeys.QUERY).graph({ entity: "cart", fields: ["id", "completed_at"], filters: { id: ids } }) : { data: [] }, done = new Set(data.filter((x) => x.completed_at).map((x) => x.id));
  const [, waiting] = await extras(req.scope).listAndCountShopChats({ person: { $ne: null }, heard_at: { $gt: new Date(Date.now() - 86_400_000) } } as never, { take: 1, select: ["id"] });
  const r = await helperRules(), s = await spending(req.scope);
  res.json({ chats: l.map((x) => ({ id: x.id, first: x.first, added: x.added, created_at: x.created_at, cost: x.cost / 1_000_000, ordered: !!x.cart_id && done.has(x.cart_id), messages: x.messages, whatsapp: !!x.visitor, number: numberOf(x.contact), person: !!x.person && reachable(x), reachable: reachable(x) })), count, offset: p.skip, limit: p.take, claude: !!(await integration("claude")), on: !!r, whatsapp: !!(await integration("whatsapp")), waiting, max: r?.limit ?? null, ...s });
}
