import type { AuthenticatedMedusaRequest, MedusaResponse } from "@medusajs/framework/http";
import { invalid } from "../../../../../lib/fields";
import { invoiceFor } from "../../../../../lib/invoice";

/** The same GST invoice the customer can download. */
export async function GET(req: AuthenticatedMedusaRequest, res: MedusaResponse) {
  const r = await invoiceFor(req.scope, req.params.id);
  if ("why" in r) throw invalid(r.why);
  res.setHeader("content-type", "application/pdf"); res.setHeader("cache-control", "private, no-store");
  res.end(r.pdf);
}
