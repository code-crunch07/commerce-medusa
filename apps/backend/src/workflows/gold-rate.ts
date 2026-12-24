import type { MedusaContainer } from "@medusajs/framework/types";
import { createStep, createWorkflow, StepResponse, transform, when, WorkflowResponse } from "@medusajs/framework/workflows-sdk";
import { updateProductsWorkflow, updateProductVariantsWorkflow } from "@medusajs/medusa/core-flows";
import { invalid } from "../lib/fields";
import { type Gold, goldProducts, onlyJewellery, planRates, pricesAt, RATE_KEY, type Rates, type Saved, savedRates, toUpdate } from "../lib/gold";
import { forget } from "../lib/integrations";
import { menus } from "../lib/menus";
import { INTEGRATIONS } from "../modules/integrations";
import type IntegrationsService from "../modules/integrations/service";

const planGoldRatesStep = createStep("plan-gold-rates", async ({ rates }: { rates: Rates }, { container }) => {
  await onlyJewellery(container);
  const plan = await planRates(container, rates, (await savedRates(container))?.rates ?? rates);
  return new StepResponse({ updates: plan.updates, skipped: plan.items.filter((x) => x.problem).length });
});

const ringRow = async (c: MedusaContainer) => { const s = c.resolve<IntegrationsService>(INTEGRATIONS), [r] = await s.listIntegrations({ key: "ring" }, { take: 1 }); return { s, r }; };
type Undo = { before: Saved | null; ring: Record<string, unknown> | null };
/** Remembers the rate, and gives the ring builder the same one. */
const saveGoldRatesStep = createStep("save-gold-rates", async ({ rates, show, changed }: { rates: Rates; show: boolean; changed: number }, { container }) => {
  const m = menus(container), [old] = await m.listSiteMenus({ key: RATE_KEY }, { take: 1 }), before = (old?.settings as unknown as Saved | undefined) ?? null, { s, r } = await ringRow(container), at = new Date().toISOString();
  const settings: Saved = { rates, at, show, history: [{ rates, at, changed }, ...(before?.history ?? [])].slice(0, 30) };
  if (old) await m.updateSiteMenus({ id: old.id, settings: settings as never }); else await m.createSiteMenus({ key: RATE_KEY, settings: settings as never });
  if (r) await s.updateIntegrations({ id: r.id, settings: { ...(r.settings ?? {}), gold_18: String(rates["18"]), gold_14: String(rates["14"]) } });
  forget();
  return new StepResponse(settings, { before, ring: (r?.settings as Record<string, unknown> | undefined) ?? null } as Undo);
}, async (undo, { container }) => {
  if (!undo) return;
  const m = menus(container), [now] = await m.listSiteMenus({ key: RATE_KEY }, { take: 1 }), { s, r } = await ringRow(container);
  if (now) { if (undo.before) await m.updateSiteMenus({ id: now.id, settings: undo.before as never }); else await m.deleteSiteMenus(now.id); }
  if (r && undo.ring) await s.updateIntegrations({ id: r.id, settings: undo.ring });
  forget();
});

/** Saves today's gold rate and changes the price of every product that follows it. Products with something missing keep their price. */
export const updateGoldRateWorkflow = createWorkflow("update-gold-rate", (input: { rates: Rates; show: boolean }) => {
  const plan = planGoldRatesStep(input);
  when({ plan }, ({ plan }) => plan.updates.length > 0).then(() => { updateProductVariantsWorkflow.runAsStep({ input: transform({ plan }, ({ plan }) => ({ product_variants: plan.updates as never })) }); });
  const saved = saveGoldRatesStep(transform({ input, plan }, ({ input, plan }) => ({ rates: input.rates, show: input.show, changed: plan.updates.length })));
  return new WorkflowResponse(transform({ saved, plan }, ({ saved, plan }) => ({ saved, changed: plan.updates.length, skipped: plan.skipped })));
});

export type GoldChange = { id: string; gold: Gold | null; jewellery?: Record<string, string>; options?: { id: string; weight: number | null; stones: number | null }[] };
const planGoldProductsStep = createStep("plan-gold-products", async ({ changes }: { changes: GoldChange[] }, { container }) => {
  await onlyJewellery(container);
  const saved = await savedRates(container), found = new Map((await goldProducts(container, changes.map((x) => x.id))).map((p) => [p.id, p])), products: { id: string; metadata: Record<string, unknown> }[] = [], variants: ReturnType<typeof toUpdate>[] = [];
  for (const x of changes) {
    const p = found.get(x.id); if (!p) throw invalid("One of these products no longer exists. Load the page again.");
    const own = new Map(x.options?.map((o) => [o.id, o])), metadata = { ...(p.metadata ?? {}), ...(x.jewellery ? { jewellery: x.jewellery } : {}), gold: x.gold };
    // The price each option has now is the starting point, whatever the rate was when it last followed.
    if (x.gold) {
      if (!saved) throw invalid("Save today's gold rate first, on the Gold rate page.");
      const { moves, problem } = pricesAt({ ...p, metadata, variants: p.variants.map((v: any) => { const g = own.get(v.id) ?? v.metadata?.gold; return { ...v, metadata: { ...(v.metadata ?? {}), gold: { weight: g?.weight ?? null, stones: g?.stones ?? null } } }; }) }, x.gold, saved.rates, saved.rates);
      if (problem) throw invalid(`${p.title}: ${problem}`);
      variants.push(...moves.map(toUpdate));
    }
    products.push({ id: p.id, metadata });
  }
  return new StepResponse({ products, variants });
});
/** Makes products follow the gold rate, or stop following it. Their price is worked out again at once. Without the rate, a product keeps the price it has. */
export const setGoldProductsWorkflow = createWorkflow("set-gold-products", (input: { changes: GoldChange[] }) => {
  const plan = planGoldProductsStep(input);
  updateProductsWorkflow.runAsStep({ input: transform({ plan }, ({ plan }) => ({ products: plan.products as never })) });
  when({ plan }, ({ plan }) => plan.variants.length > 0).then(() => { updateProductVariantsWorkflow.runAsStep({ input: transform({ plan }, ({ plan }) => ({ product_variants: plan.variants as never })) }); });
  return new WorkflowResponse(transform({ plan }, ({ plan }) => ({ products: plan.products.length, options: plan.variants.length })));
});
