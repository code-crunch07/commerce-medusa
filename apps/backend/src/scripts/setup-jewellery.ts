import type { ExecArgs } from "@medusajs/framework/types";
import { JEWELLERY } from "../data/jewellery";
import { buildSample } from "../lib/sample-shop";

/** Turns a new, empty shop into the sample jewellery shop: npx medusa exec ./src/scripts/setup-jewellery.ts "Shop name" */
export default async function setup({ container, args }: ExecArgs) { await buildSample(container, (args?.join(" ") || "Aarna Jewels").trim(), JEWELLERY); }
