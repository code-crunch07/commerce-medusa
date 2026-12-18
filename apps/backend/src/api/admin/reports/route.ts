import type { AuthenticatedMedusaRequest, MedusaResponse } from "@medusajs/framework/http";
import { period, report } from "../../../lib/reports";

export async function GET(req: AuthenticatedMedusaRequest, res: MedusaResponse) { res.json(await report(req.scope, period(req.query))); }
