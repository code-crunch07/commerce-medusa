import type { MedusaRequest, MedusaResponse } from "@medusajs/framework/http";
import { cancelVisit, visitFor } from "../../../../lib/visits";

/** One booking, for whoever has its link. */
export async function GET(req: MedusaRequest, res: MedusaResponse) { res.json({ visit: await visitFor(req.scope, req.params.id) }); }
/** Cancels it. */
export async function DELETE(req: MedusaRequest, res: MedusaResponse) { await cancelVisit(req.scope, req.params.id, "customer"); res.json({ visit: await visitFor(req.scope, req.params.id) }); }
