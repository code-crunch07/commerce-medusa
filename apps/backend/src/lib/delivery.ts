import type { MedusaContainer } from "@medusajs/framework/types";
import { ContainerRegistrationKeys } from "@medusajs/framework/utils";

export type Delivery = { id: string; name: string; charge: number; free_over: number | null; simple: boolean };
const num = (v: unknown) => Number(v ?? 0);
/** The ways to deliver, with the charge and the order total above which it is free. */
export async function deliveries(c: MedusaContainer): Promise<Delivery[]> {
  const { data } = await c.resolve(ContainerRegistrationKeys.QUERY).graph({ entity: "shipping_option", fields: ["id", "name", "price_type", "created_at", "rules.attribute", "rules.value", "prices.id", "prices.amount", "prices.currency_code", "prices.price_rules.attribute", "prices.price_rules.operator", "prices.price_rules.value"] });
  return (data as any[]).filter((o) => !(o.rules ?? []).some((r: any) => r.attribute === "is_return" && String(r.value) === "true")).sort((a, b) => +new Date(a.created_at) - +new Date(b.created_at)).map((o) => {
    const prices = (o.prices ?? []) as any[], base = prices.filter((p) => !p.price_rules?.length), ruled = prices.filter((p) => p.price_rules?.length), r = ruled[0]?.price_rules[0];
    const simple = o.price_type === "flat" && base.length === 1 && base[0].currency_code === "inr" && (!ruled.length || (ruled.length === 1 && ruled[0].price_rules.length === 1 && r.attribute === "item_total" && r.operator === "gt" && num(ruled[0].amount) === 0));
    return { id: o.id, name: o.name, charge: num(base[0]?.amount), free_over: simple && r ? num(r.value) : null, simple };
  });
}
/** What the website says about free delivery. Null when there is more than one answer. */
export async function publicDelivery(c: MedusaContainer) {
  const [d, ...more] = await deliveries(c);
  return d?.simple && !more.length ? { charge: d.charge, free_over: d.charge ? d.free_over : 0 } : { charge: null, free_over: null };
}
