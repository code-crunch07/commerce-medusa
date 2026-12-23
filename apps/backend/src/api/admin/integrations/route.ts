import type { AuthenticatedMedusaRequest, MedusaResponse } from "@medusajs/framework/http";
import { view } from "../../../lib/integration-view";
import { DEFS } from "../../../lib/integrations";
import { menus } from "../../../lib/menus";

/** The ring builder is only offered to a shop that sells jewellery. */
export async function GET(req: AuthenticatedMedusaRequest, res: MedusaResponse) {
  const [shop] = await menus(req.scope).listSiteMenus({ key: "shop" }, { take: 1 }), rings = (shop?.settings as { type?: string } | undefined)?.type === "jewellery";
  res.json({ integrations: await Promise.all(DEFS.filter((d) => d.key !== "ring" || rings).map(view)) });
}
