import { AbstractAuthModuleProvider, MedusaError, ModuleProvider, Modules } from "@medusajs/framework/utils";
import type { AuthenticationInput, AuthenticationResponse, AuthIdentityProviderService } from "@medusajs/framework/types";
import { GoogleAuthService } from "@medusajs/auth-google/dist/services/google";
import { storeUrl } from "../../lib/emails";
import { integration } from "../../lib/integrations";

/** Medusa's own Google login, with the keys from the admin instead of a file. */
class GoogleLogin extends AbstractAuthModuleProvider {
  static identifier = "google";
  static DISPLAY_NAME = "Google";
  private deps: any;
  constructor(container: any) { super(); this.deps = container; }
  private async real() {
    const v = await integration("google");
    if (!v) throw new MedusaError(MedusaError.Types.NOT_ALLOWED, "Google login is off.");
    return new GoogleAuthService({ logger: this.deps.logger } as any, { clientId: v.client_id, clientSecret: v.client_secret, callbackUrl: `${storeUrl()}/api/google/callback` } as any);
  }
  async register(): Promise<AuthenticationResponse> { throw new MedusaError(MedusaError.Types.NOT_ALLOWED, "Not used for Google."); }
  /** The return address is always our own, whatever the caller asks for. */
  async authenticate(d: AuthenticationInput, s: AuthIdentityProviderService) { return (await this.real()).authenticate({ ...d, query: {}, body: {} } as any, s as any) as Promise<AuthenticationResponse>; }
  async validateCallback(d: AuthenticationInput, s: AuthIdentityProviderService) { return (await this.real()).validateCallback({ ...d, query: Object.fromEntries(Object.entries(d.query ?? {}).map(([k, v]) => [k, k === "code" ? encodeURIComponent(String(v)) : v])) } as any, s as any) as Promise<AuthenticationResponse>; }
}
export default ModuleProvider(Modules.AUTH, { services: [GoogleLogin] });
