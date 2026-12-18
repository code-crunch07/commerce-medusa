import type { AuthenticatedMedusaRequest, MedusaResponse } from "@medusajs/framework/http";
import { CONTACT } from "../../../modules/contact";
import type ContactService from "../../../modules/contact/service";

export async function GET(req: AuthenticatedMedusaRequest, res: MedusaResponse) {
  const { status, q, offset } = req.query as Record<string, string | undefined>, take = 20, skip = Math.max(0, Math.floor(Number(offset)) || 0);
  const [messages, count] = await req.scope.resolve<ContactService>(CONTACT).listAndCountContactMessages(
    { ...(status === "open" || status === "done" ? { status } : {}), ...(q ? { q: String(q).slice(0, 100) } : {}) } as never, { take, skip, order: { created_at: "DESC" } });
  res.json({ messages, count, offset: skip, limit: take });
}
