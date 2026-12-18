import { createHmac, randomInt, timingSafeEqual } from "crypto";
import { AbstractAuthModuleProvider, MedusaError, ModuleProvider, Modules } from "@medusajs/framework/utils";
import type { AuthenticationInput, AuthenticationResponse, AuthIdentityProviderService, Logger } from "@medusajs/framework/types";
import { base, integration } from "../../lib/integrations";

const LIFE = 10 * 60_000, TRIES = 5;
type Saved = { hash: string; until: number; tries: number; phone: string };
const hash = (phone: string, code: string) => createHmac("sha256", process.env.JWT_SECRET!).update(`${phone}:${code}`).digest("hex");
/** Two steps through the same address: a number asks for a code, a number with the code logs in. */
class OtpLogin extends AbstractAuthModuleProvider {
  static identifier = "otp";
  static DISPLAY_NAME = "Mobile code";
  private logger: Logger;
  constructor(container: { logger: Logger }) { super(); this.logger = container.logger; }
  async register(): Promise<AuthenticationResponse> { throw new MedusaError(MedusaError.Types.NOT_ALLOWED, "Not used for mobile codes."); }
  async validateCallback(): Promise<AuthenticationResponse> { throw new MedusaError(MedusaError.Types.NOT_ALLOWED, "Not used for mobile codes."); }

  async authenticate({ body }: AuthenticationInput, s: AuthIdentityProviderService): Promise<AuthenticationResponse> {
    const v = await integration("msg91"), phone = String(body?.phone ?? ""), code = String(body?.code ?? ""), key = `otp:${phone}`;
    if (!v) return { success: false, error: "Mobile login is off." };
    if (!/^[6-9]\d{9}$/.test(phone)) return { success: false, error: "Enter a 10-digit mobile number." };
    if (!code) {
      const otp = String(randomInt(100_000, 1_000_000));
      const url = `${base("MSG91_API_URL", "https://control.msg91.com")}/api/v5/otp?${new URLSearchParams({ template_id: v.template_id, mobile: `91${phone}`, otp, otp_expiry: "10" })}`;
      const r = await fetch(url, { method: "POST", headers: { authkey: v.auth_key, "content-type": "application/json" }, body: "{}", signal: AbortSignal.timeout(15_000) }).catch(() => null);
      const j = (await r?.json().catch(() => null)) as { type?: string; message?: string } | null;
      // The code itself is never written to the log.
      if (!r?.ok || j?.type !== "success") { this.logger.error(`MSG91 did not send a code: ${j?.message ?? r?.status ?? "no answer"}`); return { success: false, error: "We could not send a code. Please try again." }; }
      await s.setState(key, { hash: hash(phone, otp), until: Date.now() + LIFE, tries: 0, phone } satisfies Saved);
      return { success: true, location: "code-sent" };
    }
    const saved = (await s.getState(key)) as Saved | null;
    if (!saved || saved.until < Date.now() || saved.tries >= TRIES) return { success: false, error: "This code has expired. Ask for a new one." };
    const a = Buffer.from(saved.hash, "hex"), b = Buffer.from(hash(phone, code), "hex");
    // Reading a code uses it up, so after a wrong guess it is put back with one try less.
    if (!timingSafeEqual(a, b)) { await s.setState(key, { ...saved, tries: saved.tries + 1 }); return { success: false, error: "That code is not right." }; }
    try { return { success: true, authIdentity: await s.retrieve({ entity_id: phone }) }; } catch (e) {
      if ((e as MedusaError).type !== MedusaError.Types.NOT_FOUND) throw e;
      return { success: true, authIdentity: await s.create({ entity_id: phone, user_metadata: { phone } }) };
    }
  }
}
export default ModuleProvider(Modules.AUTH, { services: [OtpLogin] });
