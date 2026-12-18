import type { MedusaRequest, MedusaResponse } from "@medusajs/framework/http";
import { menus } from "../../lib/menus";

/** The logo and browser icon chosen under Logo and icon, for the admin login page, which has no store key. Empty means the built-in ones. */
export async function GET(req: MedusaRequest, res: MedusaResponse) {
  const rows = await menus(req.scope).listSiteMenus({ key: ["brand", "theme"] }, { take: 2 }), of = (k: string) => (rows.find((r) => r.key === k)?.settings ?? {}) as Record<string, string | null>;
  const s = of("brand"), t = of("theme");
  res.set("cache-control", "public, max-age=60").json({ logo: s.logo ?? null, favicon: s.favicon ?? null, admin: { navy: t.admin_navy ?? null, gold: t.admin_gold ?? null } });
}
