import { AbstractNotificationProviderService, MedusaError } from "@medusajs/framework/utils";
import { base, integration } from "../../lib/integrations";
import type { ProviderSendNotificationDTO, ProviderSendNotificationResultsDTO } from "@medusajs/framework/types";

const wait = (ms: number) => new Promise((ok) => setTimeout(ok, ms));

/** Sends email through Brevo: https://developers.brevo.com/reference/sendtransacemail */
export default class BrevoProvider extends AbstractNotificationProviderService {
  static identifier = "brevo";

  async send(n: ProviderSendNotificationDTO): Promise<ProviderSendNotificationResultsDTO> {
    const v = await integration("brevo");
    if (!v) throw new MedusaError(MedusaError.Types.NOT_ALLOWED, "Brevo is not connected.");
    const { api_key: apiKey, from, from_name: fromName } = v, replyTo = (n.provider_data?.reply_to as string | undefined) || v.reply_to;
    if (!n.content?.subject || !n.content.html) throw new MedusaError(MedusaError.Types.INVALID_DATA, "This email has no subject or content.");
    const body = JSON.stringify({
      sender: { email: from, name: (fromName || (n.provider_data?.shop as string | undefined) || "Etzin").slice(0, 70) }, to: [{ email: n.to }], ...(replyTo ? { replyTo: { email: replyTo } } : {}),
      subject: n.content.subject, htmlContent: n.content.html, textContent: n.content.text, tags: [n.template],
    });
    for (let tries = 1; ; tries++) {
      const r = await fetch(`${base("BREVO_API_URL", "https://api.brevo.com")}/v3/smtp/email`, { method: "POST", headers: { "api-key": apiKey, "content-type": "application/json", accept: "application/json" }, body, signal: AbortSignal.timeout(20_000) });
      const j = await r.json().catch(() => ({})) as { messageId?: string; code?: string; message?: string };
      if (r.ok) return { id: j.messageId };
      // Busy or briefly down: try again. Anything else (wrong key, unknown sender) will not fix itself.
      if ((r.status === 429 || r.status >= 500) && tries < 3) { await wait(tries * 2000); continue; }
      throw new MedusaError(MedusaError.Types.UNEXPECTED_STATE, `Brevo refused the email (${r.status} ${j.code ?? ""}): ${j.message ?? "no reason given"}`);
    }
  }
}
