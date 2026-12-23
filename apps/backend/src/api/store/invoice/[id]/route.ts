import type { MedusaRequest, MedusaResponse } from "@medusajs/framework/http";
import { MedusaError } from "@medusajs/framework/utils";
import { getShop } from "../../../../lib/menus";
import { invalid } from "../../../../lib/fields";
import { invoiceFor } from "../../../../lib/invoice";

/** Like the order page itself, this opens with the long order id, which cannot be guessed. */
export async function GET(req: MedusaRequest, res: MedusaResponse) {
  if (!/^order_[A-Za-z0-9]{20,40}$/.test(req.params.id)) throw new MedusaError(MedusaError.Types.NOT_FOUND, "No such order.");
  const r = await invoiceFor(req.scope, req.params.id);
  if ("why" in r) throw invalid(r.why);
  res.setHeader("content-type", "application/pdf"); res.setHeader("content-disposition", `attachment; filename="${(await getShop(req.scope)).name.replace(/[^A-Za-z0-9]+/g, "-")}-invoice-${r.number.replace(/\W/g, "-")}.pdf"`); res.setHeader("cache-control", "private, no-store");
  res.end(r.pdf);
}
