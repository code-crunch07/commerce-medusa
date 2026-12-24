import { completeCartWorkflow } from "@medusajs/medusa/core-flows";
import { checkCard } from "../../lib/gift-cards";
import { check } from "../../lib/points";

completeCartWorkflow.hooks.validate(async ({ input }, { container }) => { await check(container, input.id); await checkCard(container, input.id); });
