import type { ExecArgs } from "@medusajs/framework/types";
import { FASHION } from "../data/fashion";
import { buildSample } from "../lib/sample-shop";

/** Turns a new, empty shop into the sample fashion shop: npx medusa exec ./src/scripts/setup-fashion.ts "Shop name" */
export default async function setup({ container, args }: ExecArgs) { await buildSample(container, (args?.join(" ") || "Mogra Street").trim(), FASHION); }
