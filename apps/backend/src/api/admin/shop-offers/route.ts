import type { AuthenticatedMedusaRequest, MedusaResponse } from "@medusajs/framework/http";
import { ContainerRegistrationKeys } from "@medusajs/framework/utils";
import { z } from "@medusajs/framework/zod";
import { createPromotionsWorkflow } from "@medusajs/medusa/core-flows";
import { invalid, optional, read } from "../../../lib/fields";
import { covered, DATES, days, MIN_RULE, offers, SCOPE } from "../../../lib/shop-offers";
import { amount } from "../../../lib/shop-products";

const LIMIT = 20;
export async function GET(req: AuthenticatedMedusaRequest, res: MedusaResponse) {
  const { status = "", q = "", offset = "0" } = req.query as Record<string, string>, skip = Math.max(0, Math.floor(Number(offset)) || 0), term = String(q).trim().toLowerCase();
  // Codes that can still join a campaign: no campaign and no dates of their own.
  if (req.query.free) return void res.json({ offers: (await offers(req.scope, { campaign_id: null })).filter((o) => o.state === "live" || o.state === "off") });
  const rows = (await offers(req.scope)).filter((o) => (!term || `${o.code} ${o.gives} ${o.where}`.toLowerCase().includes(term)) && (!status || (status === "over" ? ["ended", "used_up", "off"].includes(o.state) : o.state === status)));
  res.json({ count: rows.length, offset: skip, limit: LIMIT, offers: rows.slice(skip, skip + LIMIT) });
}
const BODY = z.object({
  code: z.string({ message: "Add a code." }).transform((s) => s.trim().toUpperCase()).pipe(z.string().regex(/^[A-Z0-9][A-Z0-9_-]{2,29}$/, "Use 3 to 30 letters and numbers for the code, without spaces.")),
  kind: z.enum(["percent", "rupees"]), value: amount("the discount"), min: amount("the smallest order").nullable(), limit: z.number({ message: "Enter how many times as a whole number." }).int("Enter how many times as a whole number.").min(1, "The code must work at least once.").max(1_000_000).nullable(), campaign_id: optional(z.string()), ...SCOPE, ...DATES,
});
/** Adds a discount code from the Add offer page. */
export async function POST(req: AuthenticatedMedusaRequest, res: MedusaResponse) {
  const b = read(BODY, req.body), { starts, ends } = days(b);
  if (b.kind === "percent" && b.value > 95) throw invalid("Keep the discount to 95% or less.");
  const { data: taken } = await req.scope.resolve(ContainerRegistrationKeys.QUERY).graph({ entity: "promotion", fields: ["id"], filters: { code: b.code } });
  if (taken.length) throw invalid(`The code ${b.code} already exists. Use another one, or switch the old one on again.`);
  if (b.campaign_id && !(await req.scope.resolve(ContainerRegistrationKeys.QUERY).graph({ entity: "campaign", fields: ["id"], filters: { id: b.campaign_id } })).data.length) throw invalid("That campaign no longer exists.");
  const part = await covered(req.scope, b), target_rules = part ? [{ attribute: part.categories ? "items.product.categories.id" : "items.product.id", operator: "in" as const, values: part.categories ?? part.products! }] : [];
  const { result: [made] } = await createPromotionsWorkflow(req.scope).run({ input: { promotionsData: [{
    code: b.code, type: "standard", status: "active", is_tax_inclusive: true, is_automatic: false, limit: b.limit,
    application_method: { type: b.kind === "percent" ? "percentage" : "fixed", target_type: "items", allocation: "across", value: b.value, currency_code: "inr", target_rules },
    // The total of the items with GST, before any discount.
    rules: b.min ? [{ attribute: MIN_RULE, operator: "gte", values: [String(b.min)] }] : [],
    ...(b.campaign_id ? { campaign_id: b.campaign_id } : starts || ends ? { campaign: { name: b.code, campaign_identifier: `${b.code}-${Date.now().toString(36)}`, starts_at: starts, ends_at: ends } } : {}),
  }] as never } });
  res.json({ id: made.id });
}
