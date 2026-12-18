import type { AuthenticatedMedusaRequest, MedusaResponse } from "@medusajs/framework/http";
import { view } from "../../../lib/integration-view";
import { DEFS } from "../../../lib/integrations";

export async function GET(_: AuthenticatedMedusaRequest, res: MedusaResponse) { res.json({ integrations: await Promise.all(DEFS.map(view)) }); }
