import type { MedusaRequest, MedusaResponse } from "@medusajs/framework/http";
import { menus } from "../../lib/menus";

/** The logo and browser icon chosen under Logo and icon, for the admin login page, which has no store key. Empty means the built-in ones. */
export async function GET(req: MedusaRequest, res: MedusaResponse) {
  const [b] = await menus(req.scope).listSiteMenus({ key: "brand" }, { take: 1 });
  const s = (b?.settings ?? {}) as { logo?: string | null; favicon?: string | null };
  res.set("cache-control", "public, max-age=60").json({ logo: s.logo ?? null, favicon: s.favicon ?? null });
}
