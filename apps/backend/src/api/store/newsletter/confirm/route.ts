import type { MedusaRequest, MedusaResponse } from "@medusajs/framework/http";
import { ContainerRegistrationKeys } from "@medusajs/framework/utils";
import { extras, signed } from "../../../../lib/extras";
import { invalid } from "../../../../lib/fields";
import { base, integration } from "../../../../lib/integrations";

export async function POST(req: MedusaRequest, res: MedusaResponse) {
  const { id, key } = req.body as Record<string, string>, s = extras(req.scope), logger = req.scope.resolve(ContainerRegistrationKeys.LOGGER);
  const [x] = signed("newsletter", String(id), key) ? await s.listSubscribers({ id: String(id) }, { take: 1 }) : [];
  if (!x) throw invalid("This link does not work.");
  await s.updateSubscribers({ id: x.id, status: "confirmed", confirmed_at: new Date() });
  const v = await integration("brevo");
  if (v?.list_id) await fetch(`${base("BREVO_API_URL", "https://api.brevo.com")}/v3/contacts`, { method: "POST", headers: { "api-key": v.api_key, "content-type": "application/json" }, body: JSON.stringify({ email: x.email, listIds: [Number(v.list_id)], updateEnabled: true }), signal: AbortSignal.timeout(15_000) })
    .then((r) => { if (!r.ok) logger.error(`Brevo did not add subscriber ${x.id} to list ${v.list_id} (${r.status}).`); }, () => logger.error(`Brevo did not answer for subscriber ${x.id}.`));
  res.json({ email: x.email });
}
