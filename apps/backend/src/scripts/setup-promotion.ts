import { ExecArgs } from "@medusajs/framework/types";
import { ContainerRegistrationKeys, Modules } from "@medusajs/framework/utils";
import { createPromotionsWorkflow } from "@medusajs/medusa/core-flows";

/** SAVE10: 10% off every item. Safe to run again. */
export default async function setupPromotion({ container }: ExecArgs) {
  const logger = container.resolve(ContainerRegistrationKeys.LOGGER);
  const [found] = await container.resolve(Modules.PROMOTION).listPromotions({ code: "SAVE10" });
  if (found) return logger.info("SAVE10 already exists.");
  await createPromotionsWorkflow(container).run({
    input: { promotionsData: [{ code: "SAVE10", type: "standard", status: "active", is_tax_inclusive: true, application_method: { type: "percentage", target_type: "items", allocation: "across", value: 10, currency_code: "inr" } }] },
  });
  logger.info("SAVE10 created.");
}
