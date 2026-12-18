import { completeCartWorkflow } from "@medusajs/medusa/core-flows";
import { check } from "../../lib/points";

completeCartWorkflow.hooks.validate(async ({ input }, { container }) => { await check(container, input.id); });
