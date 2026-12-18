import type { AuthenticatedMedusaRequest, MedusaResponse } from "@medusajs/framework/http";
import { createPriceListsWorkflow } from "@medusajs/medusa/core-flows";
import { z } from "@medusajs/framework/zod";
import { invalid, line, read } from "../../../lib/fields";
import { DATES, days, SCOPE } from "../../../lib/shop-offers";
import { salePrices, sales } from "../../../lib/shop-sales";

const LIMIT = 20;
export async function GET(req: AuthenticatedMedusaRequest, res: MedusaResponse) {
  const { status = "", q = "", offset = "0" } = req.query as Record<string, string>, skip = Math.max(0, Math.floor(Number(offset)) || 0), term = String(q).trim().toLowerCase();
  const rows = (await sales(req.scope)).filter((l) => (!term || l.title.toLowerCase().includes(term)) && (!status || (status === "over" ? ["ended", "off"].includes(l.state) : l.state === status)));
  res.json({ count: rows.length, offset: skip, limit: LIMIT, sales: rows.slice(skip, skip + LIMIT) });
}
export const CUT = z.object({ percent: z.number({ message: "Enter the discount as a number." }).int("Use a whole number for the discount.").min(1, "The discount must be at least 1%.").max(95, "Keep the discount to 95% or less."), ...SCOPE });
const BODY = CUT.extend({ title: line("a name", 80), ...DATES });
/** Starts a sale from the Add sale page. The normal prices stay as they are. */
export async function POST(req: AuthenticatedMedusaRequest, res: MedusaResponse) {
  const b = read(BODY, req.body), { starts, ends } = days(b), { prices } = await salePrices(req.scope, b);
  if (!prices.length) throw invalid("None of these products has a price to lower.");
  const { result: [made] } = await createPriceListsWorkflow(req.scope).run({ input: { price_lists_data: [{ title: b.title, description: `${b.percent}% off`, type: "sale", status: "active", starts_at: starts?.toISOString(), ends_at: ends?.toISOString(), prices }] as never } });
  res.json({ id: made.id });
}
