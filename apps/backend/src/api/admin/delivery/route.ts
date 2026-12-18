import type { AuthenticatedMedusaRequest, MedusaResponse } from "@medusajs/framework/http";
import { ContainerRegistrationKeys } from "@medusajs/framework/utils";
import { z } from "@medusajs/framework/zod";
import { updateShippingOptionsWorkflow } from "@medusajs/medusa/core-flows";
import { deliveries } from "../../../lib/delivery";
import { invalid, line, read } from "../../../lib/fields";
import { amount } from "../../../lib/shop-products";

const SAYS = /(?:free|ship|deliver|order)[^₹]{0,40}₹\s?([\d,]+)/gi;
/** Texts typed by the shop that name a different amount for free delivery. */
async function oldTexts(req: AuthenticatedMedusaRequest, over: number | null) {
  const query = req.scope.resolve(ContainerRegistrationKeys.QUERY), wrong = (x: unknown) => [...JSON.stringify(x ?? "").matchAll(SAYS)].some((m) => Number(m[1].replace(/,/g, "")) !== over);
  const [menus, sections] = await Promise.all([query.graph({ entity: "site_menu", fields: ["key", "settings"] }), query.graph({ entity: "home_section", fields: ["id", "title", "text", "settings"] })]);
  return [...((menus.data as any[]).some((m) => m.key === "top" && wrong(m.settings)) ? [{ label: "Menus, top bar", to: "/menus" }] : []), ...((sections.data as any[]).some(wrong) ? [{ label: "Homepage", to: "/homepage" }] : [])];
}
export async function GET(req: AuthenticatedMedusaRequest, res: MedusaResponse) {
  const options = await deliveries(req.scope), one = options.length === 1 && options[0].simple ? options[0] : null;
  res.json({ options, old_texts: one ? await oldTexts(req, one.free_over) : [] });
}
const BODY = z.object({ id: z.string(), name: line("a name", 60), charge: z.literal(0).or(amount("the charge")), free_over: amount("the order total").nullable() });
export async function POST(req: AuthenticatedMedusaRequest, res: MedusaResponse) {
  const b = read(BODY, req.body), now = (await deliveries(req.scope)).find((o) => o.id === b.id);
  if (!now) throw invalid("This way to deliver no longer exists. Open the page again.");
  if (!now.simple) throw invalid("This one has its own price rules. Change it under Stock and delivery areas.");
  await updateShippingOptionsWorkflow(req.scope).run({ input: [{ id: b.id, name: b.name, prices: [{ currency_code: "inr", amount: b.charge }, ...(b.free_over != null && b.charge > 0 ? [{ currency_code: "inr", amount: 0, rules: [{ attribute: "item_total", operator: "gt", value: b.free_over }] }] : [])] }] as never });
  res.json({ saved: true });
}
