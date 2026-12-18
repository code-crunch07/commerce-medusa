import type { AuthenticatedMedusaRequest, MedusaResponse } from "@medusajs/framework/http";
import { homepage } from "../../../../lib/homepage";
import { readOrder } from "../../../../lib/order";

export async function POST(req: AuthenticatedMedusaRequest, res: MedusaResponse) {
  const service = homepage(req.scope), have = await service.listHomeSections({}, { take: 100, select: ["id"] });
  await service.updateHomeSections(readOrder(req.body, have));
  res.json({ saved: true });
}
