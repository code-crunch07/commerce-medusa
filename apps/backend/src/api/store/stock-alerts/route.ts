import type { MedusaRequest, MedusaResponse } from "@medusajs/framework/http";
import { ContainerRegistrationKeys } from "@medusajs/framework/utils";
import { emailOf, extras, isDuplicate } from "../../../lib/extras";
import { invalid } from "../../../lib/fields";
import { option } from "../../../lib/order-text";

export async function POST(req: MedusaRequest, res: MedusaResponse) {
  const b = req.body as Record<string, unknown>, email = emailOf(b?.email), id = String(b?.variant_id ?? "");
  if (!email) throw invalid("Enter a valid email address.");
  const { data: [v] } = await req.scope.resolve(ContainerRegistrationKeys.QUERY).graph({ entity: "variant", fields: ["id", "title", "product.title", "product.handle", "product.status"], filters: { id } });
  if (!v || (v as any).product?.status !== "published") throw invalid("This product is not available.");
  const p = (v as any).product, s = extras(req.scope);
  const [had] = await s.listStockAlerts({ email, variant_id: id, sent_at: null } as never, { take: 1 });
  if (!had) await s.createStockAlerts({ email, variant_id: id, product_title: p.title, option: option({ variant_title: v.title }), handle: p.handle }).catch((e) => { if (!isDuplicate(e)) throw e; });
  res.status(201).json({ saved: true });
}
