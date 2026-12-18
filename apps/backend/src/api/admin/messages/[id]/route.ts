import type { AuthenticatedMedusaRequest, MedusaResponse } from "@medusajs/framework/http";
import { MedusaError } from "@medusajs/framework/utils";
import { z } from "@medusajs/framework/zod";
import { CONTACT } from "../../../../modules/contact";
import type ContactService from "../../../../modules/contact/service";

export async function POST(req: AuthenticatedMedusaRequest, res: MedusaResponse) {
  const b = z.object({ status: z.enum(["open", "done"]) }).safeParse(req.body);
  if (!b.success) throw new MedusaError(MedusaError.Types.INVALID_DATA, "Unknown status.");
  const service = req.scope.resolve<ContactService>(CONTACT);
  await service.retrieveContactMessage(req.params.id);
  res.json({ message: await service.updateContactMessages({ id: req.params.id, status: b.data.status }) });
}
