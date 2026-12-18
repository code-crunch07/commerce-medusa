import type { AuthenticatedMedusaRequest, MedusaResponse } from "@medusajs/framework/http";
import { MedusaError } from "@medusajs/framework/utils";
import { sales } from "../../../../lib/shop-sales";

export async function GET(req: AuthenticatedMedusaRequest, res: MedusaResponse) {
  const [sale] = await sales(req.scope, { id: req.params.id });
  if (!sale) throw new MedusaError(MedusaError.Types.NOT_FOUND, "This price list no longer exists.");
  res.json({ sale });
}
