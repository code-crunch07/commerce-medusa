import type { MedusaContainer } from "@medusajs/framework/types";
import { ContainerRegistrationKeys } from "@medusajs/framework/utils";
import { z } from "@medusajs/framework/zod";
import { invalid, optional } from "./fields";
import { isTest, listOrders } from "./shop-orders";

const query = (c: MedusaContainer) => c.resolve(ContainerRegistrationKeys.QUERY);
export type State = "live" | "scheduled" | "ended" | "used_up" | "off";
/** Where an offer or a sale stands right now. */
export function stateOf(x: { on: boolean; starts?: string | Date | null; ends?: string | Date | null; limit?: number | null; used?: number }): State {
  const now = Date.now();
  if (!x.on) return "off";
  if (x.ends && new Date(x.ends).getTime() <= now) return "ended";
  if (x.limit != null && (x.used ?? 0) >= x.limit) return "used_up";
  return x.starts && new Date(x.starts).getTime() > now ? "scheduled" : "live";
}
/** What an offer or a sale covers, as chosen in the admin. */
export const SCOPE = { scope: z.enum(["all", "category", "products"]), category_id: optional(z.string()), product_ids: z.array(z.string()).max(200, "Choose at most 200 products.").default([]) };
const date = optional(z.string().regex(/^\d{4}-\d{2}-\d{2}$/, "Choose a valid date.").refine((d) => !Number.isNaN(Date.parse(d)), "Choose a valid date."));
export const DATES = { starts: date, ends: date };
/** Whole days in India: a start counts from midnight and an end runs to the last second of that day. */
export function days(b: { starts: string | null; ends: string | null }) {
  const starts = b.starts ? new Date(`${b.starts}T00:00:00+05:30`) : null, ends = b.ends ? new Date(`${b.ends}T23:59:59+05:30`) : null;
  if (ends && ends.getTime() <= Date.now()) throw invalid("The last day is already over. Choose a later one.");
  if (starts && ends && starts > ends) throw invalid("The last day is before the first day.");
  return { starts, ends };
}
/** The chosen category with the ones inside it, or the chosen products. Null means everything. */
export async function covered(c: MedusaContainer, b: { scope: string; category_id: string | null; product_ids: string[] }): Promise<{ categories?: string[]; products?: string[] } | null> {
  if (b.scope === "category") {
    if (!b.category_id) throw invalid("Choose a category.");
    const { data } = await query(c).graph({ entity: "product_category", fields: ["id", "parent_category_id"], filters: { $or: [{ id: b.category_id }, { parent_category_id: b.category_id }] } as never });
    if (!(data as any[]).some((x) => x.id === b.category_id)) throw invalid("That category no longer exists. Choose another one.");
    return { categories: (data as any[]).map((x) => x.id) };
  }
  if (b.scope === "products") {
    const ids = [...new Set(b.product_ids)];
    if (!ids.length) throw invalid("Choose at least one product.");
    const { data } = await query(c).graph({ entity: "product", fields: ["id"], filters: { id: ids } });
    if (data.length !== ids.length) throw invalid("One of these products no longer exists. Remove it and try again.");
    return { products: ids };
  }
  return null;
}

const MIN = "original_item_total", FIELDS = ["id", "code", "type", "status", "is_automatic", "limit", "used", "created_at", "campaign.id", "campaign.name", "campaign.campaign_identifier", "campaign.starts_at", "campaign.ends_at", "campaign.budget.type", "campaign.budget.limit", "campaign.budget.used", "application_method.type", "application_method.value", "application_method.target_type", "application_method.target_rules.attribute", "application_method.target_rules.values.value", "rules.attribute", "rules.operator", "rules.values.value"];
const rupees = (n: number) => "₹" + n.toLocaleString("en-IN", { maximumFractionDigits: 2 });
/** A code with its own dates gets a hidden campaign of the same name. Only real campaigns are shown. */
export const ownDates = (x: any, codes: string[]) => !x.budget && codes.length === 1 && x.name === codes[0] && x.campaign_identifier.startsWith(`${codes[0]}-`);
/** A campaign budget that can be spent or used up. */
export const budgetOf = (b: any) => (b?.limit == null ? null : { type: b.type as string, limit: Number(b.limit), used: Number(b.used ?? 0) });
/** Offers in plain words, newest first. The private codes behind reward points are left out. */
export async function offers(c: MedusaContainer, filters: object = {}) {
  const { data } = await query(c).graph({ entity: "promotion", fields: FIELDS, filters: { $and: [{ code: { $re: "^(?!PTS-)" } }, filters] } as never, pagination: { skip: 0, take: 500, order: { created_at: "DESC" } } }), rows = data as any[];
  const values = (attribute: string) => [...new Set(rows.flatMap((p) => (p.application_method?.target_rules ?? []).filter((r: any) => r.attribute === attribute).flatMap((r: any) => r.values.map((v: any) => v.value as string))))];
  const names = async (entity: string, field: string, ids: string[]) => new Map(ids.length ? ((await query(c).graph({ entity: entity as never, fields: ["id", field, ...(field === "name" ? ["parent_category_id"] : [])] as never, filters: { id: ids } as never })).data as any[]).map((x) => [x.id, x]) : []);
  const [cats, products] = await Promise.all([names("product_category", "name", values("items.product.categories.id")), names("product", "title", values("items.product.id"))]);
  return rows.map((p) => {
    const m = p.application_method, rules = (m?.target_rules ?? []) as any[], min = (p.rules ?? []).find((r: any) => r.attribute === MIN), value = Number(m?.value ?? 0);
    const on = (a: string, l: Map<string, any>) => rules.filter((r) => r.attribute === a).flatMap((r) => r.values.map((v: any) => l.get(v.value))).filter(Boolean);
    const inCats = on("items.product.categories.id", cats), tops = inCats.filter((x) => !inCats.some((y) => y.id === x.parent_category_id)), only = on("items.product.id", products);
    const gives = p.type === "buyget" ? "Buy and get offer" : m?.target_type === "shipping_methods" ? (m.type === "percentage" && value >= 100 ? "Free delivery" : `${m.type === "percentage" ? `${value}%` : rupees(value)} off delivery`) : `${m?.type === "percentage" ? `${value}%` : rupees(value)} off`;
    const where = p.type === "buyget" || m?.target_type === "shipping_methods" ? "" : tops.length ? tops.map((x) => x.name).join(", ") : only.length ? (only.length === 1 ? only[0].title : `${only.length} products`) : rules.length ? "some products" : "everything";
    const budget = budgetOf(p.campaign?.budget), state = stateOf({ on: p.status === "active", starts: p.campaign?.starts_at, ends: p.campaign?.ends_at, limit: p.limit, used: Number(p.used ?? 0) });
    return {
      id: p.id as string, campaign: p.campaign && !ownDates(p.campaign, [p.code]) ? { id: p.campaign.id as string, name: p.campaign.name as string } : null, code: p.code as string, automatic: !!p.is_automatic, gives, where, min: min ? Number(min.values[0]?.value) || null : null, special: (p.rules ?? []).some((r: any) => r.attribute !== MIN),
      limit: p.limit ?? null, used: Number(p.used ?? 0), starts: p.campaign?.starts_at ?? null, ends: p.campaign?.ends_at ?? null, state: state === "live" && budget && budget.used >= budget.limit ? "used_up" as State : state,
    };
  });
}
/** What one or more offers brought in. Test and cancelled orders do not count. */
export async function results(c: MedusaContainer, id: string | string[]) {
  const { data } = await query(c).graph({ entity: "order_promotion", fields: ["order_id"], filters: { promotion_id: id } as never }), ids = [...new Set((data as any[]).map((x) => x.order_id as string))];
  const all = ids.length ? (await listOrders(c, ["id", "status", "total", "discount_total", "payment_collections.payments.provider_id"], { id: ids }, 5000)).rows : [], real = all.filter((o) => !isTest(o) && o.status !== "canceled"), sum = (k: string) => real.reduce((s, o) => s + Number(o[k] ?? 0), 0);
  return { orders: real.length, sales: sum("total"), given: sum("discount_total"), tests: all.filter(isTest).length };
}
export const MIN_RULE = MIN;
