import type { AuthenticatedMedusaRequest, MedusaResponse } from "@medusajs/framework/http";
import { QUOTE } from "../../../modules/quote";
import type QuoteService from "../../../modules/quote/service";

const STATUSES = ["new", "replied", "ordered", "closed"];
export async function GET(req: AuthenticatedMedusaRequest, res: MedusaResponse) {
  const { status, q, offset } = req.query as Record<string, string | undefined>, take = 20, skip = Math.max(0, Math.floor(Number(offset)) || 0);
  const [quotes, count] = await req.scope.resolve<QuoteService>(QUOTE).listAndCountQuoteRequests(
    { ...(status && STATUSES.includes(status) ? { status } : {}), ...(q ? { q: String(q).slice(0, 100) } : {}) } as never, { take, skip, order: { number: "DESC" } });
  res.json({ quotes, count, offset: skip, limit: take });
}
