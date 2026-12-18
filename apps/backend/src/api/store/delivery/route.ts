import type { MedusaRequest, MedusaResponse } from "@medusajs/framework/http";
import { ContainerRegistrationKeys } from "@medusajs/framework/utils";
import { invalid } from "../../../lib/fields";
import { deliveryTo } from "../../../lib/shiprocket";

/** `delivery` is null when no courier is connected or it did not answer. */
export async function GET(req: MedusaRequest, res: MedusaResponse) {
  const pin = String(req.query.pin ?? "");
  if (!/^[1-9]\d{5}$/.test(pin)) throw invalid("Enter a valid 6-digit pincode.");
  const delivery = await deliveryTo(pin).catch((e) => { req.scope.resolve(ContainerRegistrationKeys.LOGGER).warn(`Pincode check failed: ${(e as Error).message}`); return null; });
  res.json({ delivery });
}
