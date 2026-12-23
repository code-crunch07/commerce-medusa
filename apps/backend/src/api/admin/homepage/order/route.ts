import type { AuthenticatedMedusaRequest, MedusaResponse } from "@medusajs/framework/http";
import { homepage } from "../../../../lib/homepage";
import { readOrder } from "../../../../lib/order";

/** Saves the order. With `hidden`, a list of ids, it also saves which sections show. */
export async function POST(req: AuthenticatedMedusaRequest, res: MedusaResponse) {
  const service = homepage(req.scope), have = await service.listHomeSections({}, { take: 100, select: ["id"] });
  const order = readOrder(req.body, have), hidden = (req.body as { hidden?: unknown } | undefined)?.hidden;
  await service.updateHomeSections(Array.isArray(hidden) ? order.map((s) => ({ ...s, visible: !hidden.includes(s.id) })) : order);
  res.json({ saved: true });
}
