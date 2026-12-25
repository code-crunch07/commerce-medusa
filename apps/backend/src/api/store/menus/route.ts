import type { MedusaRequest, MedusaResponse } from "@medusajs/framework/http";
import { publicDelivery } from "../../../lib/delivery";
import { integration } from "../../../lib/integrations";
import { helperOn } from "../../../lib/assistant";
import { activeCodes, CONTACT, menus, SHOP } from "../../../lib/menus";

export async function GET(req: MedusaRequest, res: MedusaResponse) {
  const list = await menus(req.scope).listSiteMenus({}, { take: 20 });
  const all = Object.fromEntries(list.map((m) => [m.key, m.settings])) as Record<string, Record<string, unknown>>, top = all.top as { code?: string } | undefined, offer = all.offer as { code: string; visible: boolean } | undefined;
  // An offer that has ended under Promotions leaves the website by itself.
  const on = await activeCodes(req.scope, [top?.code, offer?.code].filter((x): x is string => !!x));
  if (top?.code && !on.has(top.code)) all.top = { ...all.top, offer: "", code: null };
  if (offer && (!offer.visible || !on.has(offer.code))) delete all.offer;
  // Customers see the rate only when the shop shows what its prices are made of. Earlier rates stay in the admin.
  const gold = all.gold as { rates: unknown; at: string; show: boolean } | undefined; delete all.gold;
  const shop = { ...SHOP, ...all.shop };
  const isOn = async (k: string) => !!(await integration(k).catch(() => null));
  res.json({ helper: await helperOn(req.scope).catch(() => null), visits: await isOn("visits"), cards: await isOn("gift_cards"), gold: shop.type === "jewellery" && gold?.show ? { rates: gold.rates, at: gold.at } : null, ring: shop.type === "jewellery" && !!(await integration("ring").catch(() => null)), menus: { ...all, contact: all.contact ?? CONTACT, shop }, delivery: await publicDelivery(req.scope).catch(() => ({ charge: null, free_over: null })) });
}
