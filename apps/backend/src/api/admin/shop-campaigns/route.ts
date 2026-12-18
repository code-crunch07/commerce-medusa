import type { AuthenticatedMedusaRequest, MedusaResponse } from "@medusajs/framework/http";
import { z } from "@medusajs/framework/zod";
import { addOrRemoveCampaignPromotionsWorkflow, createCampaignsWorkflow } from "@medusajs/medusa/core-flows";
import { invalid, line, read, words } from "../../../lib/fields";
import { campaigns } from "../../../lib/shop-campaigns";
import { DATES, days, offers } from "../../../lib/shop-offers";
import { amount } from "../../../lib/shop-products";

const LIMIT = 20;
export async function GET(req: AuthenticatedMedusaRequest, res: MedusaResponse) {
  const { status = "", q = "", offset = "0" } = req.query as Record<string, string>, skip = Math.max(0, Math.floor(Number(offset)) || 0), term = String(q).trim().toLowerCase();
  const rows = (await campaigns(req.scope)).filter((x) => (!term || `${x.name} ${x.codes.map((o: any) => o.code).join(" ")}`.toLowerCase().includes(term)) && (!status || (status === "over" ? ["ended", "used_up"].includes(x.state) : x.state === status)));
  res.json({ count: rows.length, offset: skip, limit: LIMIT, campaigns: rows.slice(skip, skip + LIMIT) });
}
const BODY = z.object({ name: line("a name", 80), about: words("the note", 200), budget: z.enum(["none", "spend", "usage"]), limit: amount("the budget").nullable(), offer_ids: z.array(z.string()).max(100).default([]), ...DATES });
/** Adds a campaign from the Add campaign page, with the codes chosen for it. */
export async function POST(req: AuthenticatedMedusaRequest, res: MedusaResponse) {
  const b = read(BODY, req.body), { starts, ends } = days(b), ids = [...new Set(b.offer_ids)];
  if (b.budget !== "none" && !(b.limit && b.limit > 0)) throw invalid("Enter the limit.");
  if (b.budget === "usage" && !Number.isInteger(b.limit)) throw invalid("Enter how many orders as a whole number.");
  if (ids.length) {
    const found = await offers(req.scope, { id: ids }), taken = (found as any[]).find((o) => o.campaign || o.starts || o.ends);
    if (found.length !== ids.length) throw invalid("One of these codes no longer exists. Open the page again.");
    if (taken) throw invalid(`${taken.code} already has its own dates or campaign.`);
  }
  const { result: [made] } = await createCampaignsWorkflow(req.scope).run({ input: { campaignsData: [{
    name: b.name, description: b.about || null, campaign_identifier: `${b.name.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "") || "campaign"}-${Date.now().toString(36)}`, starts_at: starts, ends_at: ends,
    ...(b.budget === "none" ? {} : { budget: { type: b.budget, limit: b.limit, ...(b.budget === "spend" ? { currency_code: "inr" } : {}) } }),
  }] as never } });
  if (ids.length) await addOrRemoveCampaignPromotionsWorkflow(req.scope).run({ input: { id: made.id, add: ids } });
  res.json({ id: made.id });
}
