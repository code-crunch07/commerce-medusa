import type { AuthenticatedMedusaRequest, MedusaResponse } from "@medusajs/framework/http";
import { z } from "@medusajs/framework/zod";
import { read } from "../../../lib/fields";
import { goldOf, goldProducts, pricesAt, RATES, ringGold, row, savedRates } from "../../../lib/gold";
import { integration } from "../../../lib/integrations";
import { getShop } from "../../../lib/menus";
import { rupeePrice } from "../../../lib/shop-products";
import { updateGoldRateWorkflow } from "../../../workflows/gold-rate";

/** Today's rate, the products that follow it, and those that could. */
export async function GET(req: AuthenticatedMedusaRequest, res: MedusaResponse) {
  const [{ type }, saved, start, ring, all] = await Promise.all([getShop(req.scope), savedRates(req.scope), ringGold(), integration("ring"), goldProducts(req.scope)]);
  // Until a rate is saved, a made-up one is enough to see which details are missing.
  const rates = saved?.rates ?? { "24": 0, "22": 0, "18": 0, "14": 0, "9": 0 };
  res.json({ type, saved, start, ring: !!ring, products: all.map((p) => { const gold = goldOf(p), l = (p.variants ?? []).map((v: any) => Number(rupeePrice(v)?.amount)).filter((n: number) => n > 0); return { ...row(p), way: gold?.way ?? null, purity: String(p.metadata?.jewellery?.purity ?? ""), weight: String(p.metadata?.jewellery?.weight ?? ""), price: l.length ? Math.min(...l) : null, problem: pricesAt(p, gold ?? { way: "keep", making_gram: 0, making_percent: 0, stones: 0 }, rates, rates).problem }; }) });
}
export async function POST(req: AuthenticatedMedusaRequest, res: MedusaResponse) {
  const { rates, show } = read(z.object({ rates: RATES, show: z.boolean().default(true) }), req.body), { result } = await updateGoldRateWorkflow(req.scope).run({ input: { rates, show } });
  res.json(result);
}
