import type { MedusaRequest, MedusaResponse } from "@medusajs/framework/http";
import { signed } from "../../lib/extras";
import { valuesOf } from "../../lib/integrations";
import { genuine, receive } from "../../lib/whatsapp";

/** Meta asks once, to check that this address belongs to the shop. */
export async function GET(req: MedusaRequest, res: MedusaResponse) {
  const q = req.query as Record<string, string>, ok = q["hub.mode"] === "subscribe" && signed("whatsapp", "verify", q["hub.verify_token"]);
  res.status(ok ? 200 : 403).type("text/plain").send(ok ? String(q["hub.challenge"] ?? "").replace(/[^\w-]/g, "").slice(0, 200) : "");
}
/** Messages from customers. Answered straight away, because Meta sends them again when it has to wait. */
export async function POST(req: MedusaRequest, res: MedusaResponse) {
  const { enabled, values } = await valuesOf("whatsapp"), raw = (req as { rawBody?: Buffer | string }).rawBody;
  if (!values.app_secret || !raw || !genuine(values.app_secret, Buffer.from(raw), req.headers["x-hub-signature-256"])) return void res.sendStatus(403);
  res.sendStatus(200);
  if (enabled) receive(req.scope, req.body);
}
