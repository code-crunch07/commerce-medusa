import "server-only";
import { medusa } from "./session";

/** Makes the customer for a first login with Google or a mobile code, and returns a full session. */
export async function createFor(token: string, c: { email: string; first_name: string; last_name: string; phone?: string }): Promise<{ token: string } | { error: "exists" | "failed" }> {
  const r = await medusa("/store/customers", { method: "POST", token, body: JSON.stringify(c) });
  // An account with this email may belong to someone else, so it is never joined to this login without its password.
  if (!r.ok) return { error: (await r.json().catch(() => ({}))).type === "duplicate_error" ? "exists" : "failed" };
  const n = await medusa("/auth/token/refresh", { method: "POST", token });
  return n.ok ? { token: (await n.json()).token } : { error: "failed" };
}
