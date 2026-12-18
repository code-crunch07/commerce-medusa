import type { AuthenticatedMedusaRequest, MedusaResponse } from "@medusajs/framework/http";
import { ContainerRegistrationKeys } from "@medusajs/framework/utils";
import { deliveries } from "../../../lib/delivery";
import { DEFS, integration } from "../../../lib/integrations";

/** One line about each setting, for the first settings page. */
export async function GET(req: AuthenticatedMedusaRequest, res: MedusaResponse) {
  const query = req.scope.resolve(ContainerRegistrationKeys.QUERY), get = async (entity: string, fields: string[], filters?: object) => (await query.graph({ entity: entity as never, fields: fields as never, filters: filters as never })).data as any[];
  const [stores, users, invites, rates, places, options, on] = await Promise.all([
    get("store", ["id", "name"]), get("user", ["id"]), get("invite", ["id"], { accepted: false }), get("tax_rate", ["id", "rate", "is_default", "tax_region.country_code"]), get("stock_location", ["id", "name"]), deliveries(req.scope),
    Promise.all(DEFS.map((d) => integration(d.key).then((v) => (v ? d.key : null), () => null))),
  ]);
  res.json({ shop: stores[0]?.name ?? "", people: users.length, invites: invites.length, gst: rates.find((r) => r.is_default)?.rate ?? null, places: places.map((p) => p.name), delivery: options, connected: on.filter(Boolean), services: DEFS.length });
}
