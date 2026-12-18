import type { MedusaContainer } from "@medusajs/framework/types";
import { Modules } from "@medusajs/framework/utils";
import { updateRegionsWorkflow } from "@medusajs/medusa/core-flows";
import { integration } from "./integrations";

/**
 * Points checkout at Razorpay when it is on. Razorpay is then the ONLY way to pay, so the no-payment test method cannot be used.
 * When it is off, checkout places test orders.
 */
export async function syncPayments(container: MedusaContainer) {
  const on = !!(await integration("razorpay")), [region] = await container.resolve(Modules.REGION).listRegions({ currency_code: "inr" });
  await updateRegionsWorkflow(container).run({ input: { selector: { id: region.id }, update: { payment_providers: [on ? "pp_razorpay_razorpay" : "pp_system_default"] } } });
  return on;
}
