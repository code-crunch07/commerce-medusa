import type { MedusaRequest, MedusaResponse } from "@medusajs/framework/http";
import { MedusaError, Modules } from "@medusajs/framework/utils";
import { z } from "@medusajs/framework/zod";
import { CONTACT } from "../../../modules/contact";
import type ContactService from "../../../modules/contact/service";

const line = (max: number) => z.string().trim().min(1).max(max).transform((s) => s.replace(/\s+/g, " "));
const Body = z.object({
  name: line(120), email: z.string().trim().toLowerCase().max(200).regex(/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/),
  topic: z.enum(["Choosing a product", "An existing order", "Return or refund", "Warranty", "Bulk order", "Something else"]),
  order_number: line(40).or(z.literal("")).optional(), message: z.string().trim().min(1).max(4000),
  /** Hidden from people. Only robots fill it in. */
  website: z.string().max(200).optional(),
});

export async function POST(req: MedusaRequest, res: MedusaResponse) {
  const b = Body.safeParse(req.body);
  if (!b.success) throw new MedusaError(MedusaError.Types.INVALID_DATA, "Check these details: " + [...new Set(b.error.issues.map((i) => i.path[0]))].join(", "));
  const { website, ...m } = b.data;
  if (!website) {
    const saved = await req.scope.resolve<ContactService>(CONTACT).createContactMessages({ ...m, order_number: m.order_number || null });
    await req.scope.resolve(Modules.EVENT_BUS).emit({ name: "contact.received", data: { id: saved.id } });
  }
  res.status(201).json({ sent: true });
}
