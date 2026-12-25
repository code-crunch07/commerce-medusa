import type { AuthenticatedMedusaRequest, MedusaResponse } from "@medusajs/framework/http";
import { ContainerRegistrationKeys, MedusaError } from "@medusajs/framework/utils";
import { z } from "@medusajs/framework/zod";
import { helperRules } from "../../../../lib/assistant";
import { invalid, read } from "../../../../lib/fields";
import { view } from "../../../../lib/integration-view";
import { defOf, forget, integration, lock, type Values, valuesOf } from "../../../../lib/integrations";
import { syncPayments } from "../../../../lib/payments";
import { INTEGRATIONS } from "../../../../modules/integrations";
import type IntegrationsService from "../../../../modules/integrations/service";

const find = (key: string) => { const d = defOf(key); if (!d) throw new MedusaError(MedusaError.Types.NOT_FOUND, "Unknown integration."); return d; };
const Body = z.object({ enabled: z.boolean(), values: z.record(z.string(), z.string().max(1000)).default({}) });

export async function POST(req: AuthenticatedMedusaRequest, res: MedusaResponse) {
  const d = find(req.params.key), b = read(Body, req.body), settings: Values = {}, secrets: Values = {};
  let old: Values = {}; try { old = (await valuesOf(d.key)).values; } catch { /* the locked values can no longer be read: they must be typed again */ }
  const missing: string[] = [];
  for (const f of d.fields) {
    const typed = b.values[f.key]?.trim(), v = typed || (f.secret || typed === undefined ? old[f.key] : "") || f.fallback || "";
    if (!v) { if (!f.optional) missing.push(f.label); continue; }
    if (f.pattern && !f.pattern.test(v)) throw invalid(f.wrong!);
    if (f.options && !f.options.includes(v)) throw invalid(`Choose a value for ${f.label}.`);
    if (f.secret) secrets[f.key] = lock(v); else settings[f.key] = v;
  }
  if (b.enabled && missing.length) throw invalid(`Fill in: ${missing.join(", ")}.`);
  if (b.enabled && d.key === "reminders" && !(await integration("brevo"))) throw invalid("Connect Brevo first. Reminders are sent by email.");
  if (b.enabled && d.key === "whatsapp" && !(await helperRules())) throw invalid("Connect Claude AI and switch on the Shopping helper first.");
  const s = req.scope.resolve<IntegrationsService>(INTEGRATIONS), [row] = await s.listIntegrations({ key: d.key }, { take: 1 });
  const data = { key: d.key, enabled: b.enabled, settings, secrets, updated_by: req.auth_context.actor_id };
  if (row) await s.updateIntegrations({ id: row.id, ...data }); else await s.createIntegrations(data);
  forget();
  if (d.key === "razorpay") await syncPayments(req.scope);
  req.scope.resolve(ContainerRegistrationKeys.LOGGER).info(`Integration ${d.key} was ${b.enabled ? "saved and is on" : "saved and is off"} by ${req.auth_context.actor_id}.`);
  res.json({ integration: await view(d) });
}
/** Removes the saved keys. */
export async function DELETE(req: AuthenticatedMedusaRequest, res: MedusaResponse) {
  const d = find(req.params.key), s = req.scope.resolve<IntegrationsService>(INTEGRATIONS), [row] = await s.listIntegrations({ key: d.key }, { take: 1 });
  if (row) await s.deleteIntegrations(row.id);
  forget();
  if (d.key === "razorpay") await syncPayments(req.scope);
  res.json({ integration: await view(d) });
}
