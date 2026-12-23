import type { MedusaRequest, MedusaResponse } from "@medusajs/framework/http";
import { menus, SHOP } from "../../lib/menus";

/** The logo and browser icon chosen under Logo and icon, for the admin login page, which has no store key. Empty means the built-in ones. */
export async function GET(req: MedusaRequest, res: MedusaResponse) {
  const rows = await menus(req.scope).listSiteMenus({ key: ["brand", "theme", "shop"] }, { take: 3 }), of = (k: string) => (rows.find((r) => r.key === k)?.settings ?? {}) as Record<string, string | null>;
  const s = of("brand"), t = of("theme"), shop = { ...SHOP, ...of("shop") };
  res.set("cache-control", "public, max-age=60").json({ name: shop.name, type: shop.type, logo: s.logo ?? null, favicon: s.favicon ?? null, admin: { navy: t.admin_navy ?? null, gold: t.admin_gold ?? null } });
}
