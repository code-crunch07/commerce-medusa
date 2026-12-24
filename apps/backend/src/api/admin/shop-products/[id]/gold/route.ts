import type { AuthenticatedMedusaRequest, MedusaResponse } from "@medusajs/framework/http";
import { MedusaError } from "@medusajs/framework/utils";
import { z } from "@medusajs/framework/zod";
import { read } from "../../../../../lib/fields";
import { goldOf, goldProducts, type OptionGold, savedRates } from "../../../../../lib/gold";
import { getShop } from "../../../../../lib/menus";
import { inOrder, rupeePrice } from "../../../../../lib/shop-products";
import { setGoldProductsWorkflow } from "../../../../../workflows/gold-rate";

const send = async (req: AuthenticatedMedusaRequest, res: MedusaResponse) => {
  const [[p], saved, { type }] = await Promise.all([goldProducts(req.scope, [req.params.id]), savedRates(req.scope), getShop(req.scope)]);
  if (!p && type === "jewellery") return res.json({ type: "", gold: null, rates: null, options: [] });
  if (!p) throw new MedusaError(MedusaError.Types.NOT_FOUND, "This product no longer exists.");
  res.json({ type, gold: goldOf(p), rates: saved?.rates ?? null, options: inOrder(p.variants ?? []).map((v) => { const g = (v.metadata?.gold ?? {}) as OptionGold; return { id: v.id, title: v.title, price: rupeePrice(v) ? Number(rupeePrice(v).amount) : null, weight: g.weight ?? null, stones: g.stones ?? null, karat: g.karat ?? null, grams: g.grams ?? null, parts: g.price === Number(rupeePrice(v)?.amount) ? g.parts ?? null : null }; }) });
};
export const GET = send;
const money = (name: string, max: number) => z.number({ message: `Enter ${name} as a number.` }).min(0, `${name[0].toUpperCase()}${name.slice(1)} cannot be less than 0.`).max(max, `Check ${name}. It is very high.`);
const BODY = z.object({ gold: z.object({ way: z.enum(["keep", "parts"]), making_gram: money("the making charge", 100_000), making_percent: money("the making percent", 200), stones: money("the value of the stones", 10_000_000) }).nullable(),
  options: z.array(z.object({ id: z.string().max(100), weight: money("the weight", 5000).nullable(), stones: money("the value of the stones", 10_000_000).nullable() })).max(200).default([]) });
/** How this product follows the gold rate. Null switches it off. */
export async function POST(req: AuthenticatedMedusaRequest, res: MedusaResponse) {
  const { gold, options } = read(BODY, req.body);
  await setGoldProductsWorkflow(req.scope).run({ input: { changes: [{ id: req.params.id, gold, options: options.map((o) => ({ ...o, weight: o.weight || null })) }] } });
  await send(req, res);
}
