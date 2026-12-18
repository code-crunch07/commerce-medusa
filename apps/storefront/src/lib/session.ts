import "server-only";
import { cookies } from "next/headers";

/* The customer's Medusa token lives in a cookie that page scripts cannot read. */
const NAME = "etzin_session", DAY = 86_400;
const API = process.env.MEDUSA_URL || process.env.NEXT_PUBLIC_MEDUSA_URL!;

export const medusa = (path: string, init: { method?: string; body?: string; token?: string } = {}) => fetch(API + path, {
  method: init.method ?? "GET", cache: "no-store", body: init.body, signal: AbortSignal.timeout(20_000),
  headers: { "x-publishable-api-key": process.env.NEXT_PUBLIC_MEDUSA_KEY!, ...(init.body ? { "content-type": "application/json" } : {}), ...(init.token ? { authorization: `Bearer ${init.token}` } : {}) },
});
export const claims = (token: string): { actor_id?: string; entity_id?: string; iat?: number; exp?: number } => { try { return JSON.parse(Buffer.from(token.split(".")[1], "base64url").toString()); } catch { return {}; } };
export async function setSession(token: string | null) {
  const c = await cookies();
  if (!token) return void c.delete(NAME);
  c.set(NAME, token, { httpOnly: true, sameSite: "lax", secure: process.env.NODE_ENV === "production" && process.env.NEXT_PUBLIC_SITE_URL!.startsWith("https"), path: "/", maxAge: Math.max(60, (claims(token).exp ?? Date.now() / 1000 + DAY) - Math.floor(Date.now() / 1000)) });
}
/** The current token, renewed when it is more than an hour old so that regular visitors stay signed in. */
export async function getSession(): Promise<string | null> {
  const token = (await cookies()).get(NAME)?.value; if (!token) return null;
  if (Date.now() / 1000 - (claims(token).iat ?? 0) < 3600) return token;
  const r = await medusa("/auth/token/refresh", { method: "POST", token }).catch(() => null);
  if (r?.status === 401) { await setSession(null); return null; }
  const fresh = r?.ok ? ((await r.json()).token as string) : null;
  if (fresh) await setSession(fresh);
  return fresh ?? token;
}
/** Only our own pages may change an account. */
export const sameSite = (req: Request) => { const o = req.headers.get("origin"); try { return !o || new URL(o).host === (req.headers.get("x-forwarded-host") ?? req.headers.get("host")); } catch { return false; } };
