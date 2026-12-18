import type { AuthenticatedMedusaRequest, MedusaResponse } from "@medusajs/framework/http";
import { extras } from "../../../../lib/extras";
import { CONTACT, menus } from "../../../../lib/menus";

/** Published reviews per number of stars, and the number customers can message, for replies. */
export async function GET(req: AuthenticatedMedusaRequest, res: MedusaResponse) {
  const [stars, [saved]] = await Promise.all([extras(req.scope).stars(), menus(req.scope).listSiteMenus({ key: "contact" }, { take: 1 })]);
  res.json({ stars, whatsapp: ((saved?.settings ?? CONTACT) as typeof CONTACT).whatsapp });
}
