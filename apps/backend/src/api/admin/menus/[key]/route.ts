import type { AuthenticatedMedusaRequest, MedusaResponse } from "@medusajs/framework/http";
import { menus, readMenu } from "../../../../lib/menus";

export async function POST(req: AuthenticatedMedusaRequest, res: MedusaResponse) {
  const key = req.params.key, settings = await readMenu(req.scope, key, req.body), service = menus(req.scope);
  const [old] = await service.listSiteMenus({ key }, { take: 1 });
  res.json({ menu: old ? await service.updateSiteMenus({ id: old.id, settings }) : await service.createSiteMenus({ key, settings }) });
}
