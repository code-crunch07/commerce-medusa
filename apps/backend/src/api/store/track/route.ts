import type { MedusaRequest, MedusaResponse } from "@medusajs/framework/http";
import { ContainerRegistrationKeys, MedusaError } from "@medusajs/framework/utils";
import { getOrderDetailWorkflow } from "@medusajs/medusa/core-flows";

/**
 * Order tracking without an account. The order number alone is not enough, because numbers run in sequence:
 * the email or mobile number used for the order must match. Both failures give the same answer.
 */
export async function POST(req: MedusaRequest<{ number?: unknown; contact?: unknown }>, res: MedusaResponse) {
  const number = Number(String(req.body?.number ?? "").replace(/\D/g, "")), contact = String(req.body?.contact ?? "").trim().toLowerCase();
  const missing = () => new MedusaError(MedusaError.Types.NOT_FOUND, "No order matches those details.");
  if (!Number.isSafeInteger(number) || number < 1 || number > 2_000_000_000 || contact.length < 6) throw missing();
  const { data } = await req.scope.resolve(ContainerRegistrationKeys.QUERY).graph({
    entity: "order",
    fields: ["id", "display_id", "email", "status", "created_at", "items.product_title", "items.variant_title", "items.thumbnail", "items.quantity", "shipping_address.city", "shipping_address.province", "shipping_address.phone",
      "fulfillments.packed_at", "fulfillments.shipped_at", "fulfillments.delivered_at", "fulfillments.canceled_at", "fulfillments.labels.tracking_number", "fulfillments.labels.tracking_url"],
    filters: { display_id: number } as never,
  });
  const o = data[0] as any;
  const digits = (v: string) => v.replace(/\D/g, "").slice(-10), phone = digits(contact);
  const match = o && (contact.includes("@") ? contact === String(o.email ?? "").toLowerCase() : phone.length === 10 && phone === digits(String(o.shipping_address?.phone ?? "")));
  if (!match) throw missing();
  // Medusa works this status out from the items; it is not a stored field.
  const { result } = await getOrderDetailWorkflow(req.scope).run({ input: { order_id: o.id, fields: ["id", "fulfillment_status"] } });
  // Only what a parcel label would show: no name, street, phone, email or prices.
  res.json({
    order: {
      display_id: o.display_id, status: o.status, created_at: o.created_at, fulfillment_status: result.fulfillment_status, fulfillments: o.fulfillments ?? [],
      items: o.items.map((i: any) => ({ product_title: i.product_title, variant_title: i.variant_title, thumbnail: i.thumbnail, quantity: i.quantity })),
      shipping_address: { city: o.shipping_address?.city, province: o.shipping_address?.province },
    },
  });
}
