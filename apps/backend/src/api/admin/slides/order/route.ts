import type { AuthenticatedMedusaRequest, MedusaResponse } from "@medusajs/framework/http";
import { readOrder } from "../../../../lib/order";
import { slides } from "../../../../lib/slides";

export async function POST(req: AuthenticatedMedusaRequest, res: MedusaResponse) {
  const service = slides(req.scope), have = await service.listHomeSlides({}, { take: 100, select: ["id"] });
  await service.updateHomeSlides(readOrder(req.body, have));
  res.json({ saved: true });
}
