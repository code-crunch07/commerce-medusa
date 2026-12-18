import { ExecArgs } from "@medusajs/framework/types";
import { ContainerRegistrationKeys } from "@medusajs/framework/utils";
import { syncPayments } from "../lib/payments";

/** The admin does this by itself when Razorpay is saved under Integrations. Only needed when the keys are in .env instead. */
export default async function setupPayments({ container }: ExecArgs) {
  container.resolve(ContainerRegistrationKeys.LOGGER).info((await syncPayments(container)) ? "Checkout now uses Razorpay." : "Razorpay is off. Checkout places test orders without payment.");
}
