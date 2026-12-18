import type { AuthenticatedMedusaRequest, MedusaResponse } from "@medusajs/framework/http";
import { MedusaError } from "@medusajs/framework/utils";
import { z } from "@medusajs/framework/zod";
import { QUOTE } from "../../../../modules/quote";
import type QuoteService from "../../../../modules/quote/service";

const Body = z.object({ status: z.enum(["new", "replied", "ordered", "closed"]).optional(), note: z.string().trim().max(5000).optional() });

export async function GET(req: AuthenticatedMedusaRequest, res: MedusaResponse) {
  res.json({ quote: await req.scope.resolve<QuoteService>(QUOTE).retrieveQuoteRequest(req.params.id) });
}
export async function POST(req: AuthenticatedMedusaRequest, res: MedusaResponse) {
  const b = Body.safeParse(req.body);
  if (!b.success) throw new MedusaError(MedusaError.Types.INVALID_DATA, "Unknown status, or the note is too long.");
  const service = req.scope.resolve<QuoteService>(QUOTE);
  await service.retrieveQuoteRequest(req.params.id);
  res.json({ quote: await service.updateQuoteRequests({ id: req.params.id, ...b.data }) });
}
