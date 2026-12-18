import type { AuthenticatedMedusaRequest, MedusaResponse } from "@medusajs/framework/http";
import { storeUrl } from "../../../../lib/emails";
import { waiting } from "../../../../lib/overview";

export async function GET(req: AuthenticatedMedusaRequest, res: MedusaResponse) {
  res.json({ ...(await waiting(req.scope)), store_url: storeUrl() });
}
