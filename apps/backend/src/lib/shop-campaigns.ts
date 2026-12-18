import type { MedusaContainer } from "@medusajs/framework/types";
import { ContainerRegistrationKeys } from "@medusajs/framework/utils";
import { budgetOf, offers, ownDates, type State, stateOf } from "./shop-offers";

/** Campaigns with their codes, newest first. Dates that belong to a single code are left out. */
export async function campaigns(c: MedusaContainer, filters: object = {}) {
  const { data } = await c.resolve(ContainerRegistrationKeys.QUERY).graph({ entity: "campaign", fields: ["id", "name", "description", "campaign_identifier", "starts_at", "ends_at", "created_at", "budget.type", "budget.limit", "budget.used", "promotions.id", "promotions.code"], filters: filters as never, pagination: { skip: 0, take: 500, order: { created_at: "DESC" } } });
  const rows = (data as any[]).filter((x) => !ownDates(x, (x.promotions ?? []).map((p: any) => p.code))), ids = rows.flatMap((x) => (x.promotions ?? []).map((p: any) => p.id as string));
  const all = new Map((ids.length ? await offers(c, { id: ids }) : []).map((o) => [o.id, o]));
  return rows.map((x) => {
    const budget = budgetOf(x.budget), codes = (x.promotions ?? []).flatMap((p: any) => all.get(p.id) ?? []);
    const state: State = stateOf({ on: true, starts: x.starts_at, ends: x.ends_at, limit: budget?.limit, used: budget?.used });
    return { id: x.id as string, name: x.name as string, about: (x.description ?? "") as string, starts: x.starts_at ?? null, ends: x.ends_at ?? null, budget, codes, state };
  });
}
