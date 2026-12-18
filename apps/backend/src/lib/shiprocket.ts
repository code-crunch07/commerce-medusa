import { createHash } from "crypto";
import { base, integration, type Values } from "./integrations";

const api = () => `${base("SHIPROCKET_API_URL", "https://apiv2.shiprocket.in")}/v1/external`;
let login: { who: string; token: string; until: number } | null = null;
/** A Shiprocket login lasts 10 days. It is renewed after 8. */
export async function shiprocketToken(v: Values, fresh = false) {
  const who = createHash("sha256").update(`${v.email}:${v.password}`).digest("hex");
  if (!fresh && login?.who === who && login.until > Date.now()) return login.token;
  const r = await fetch(`${api()}/auth/login`, { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ email: v.email, password: v.password }), signal: AbortSignal.timeout(12_000) });
  const j = (await r.json().catch(() => ({}))) as { token?: string; message?: string };
  if (!r.ok || !j.token) throw new Error(j.message || `Shiprocket refused the login (${r.status}).`);
  login = { who, token: j.token, until: Date.now() + 8 * 86_400_000 };
  return j.token;
}
export type Delivery = { served: boolean; days: number | null };
const known = new Map<string, { at: number; d: Delivery }>();
/** Whether a courier goes there and how many days it takes, or null when we cannot tell. Kept for 6 hours. */
export async function deliveryTo(pin: string): Promise<Delivery | null> {
  const v = await integration("shiprocket"); if (!v) return null;
  const key = `${v.pickup}-${pin}-${v.weight}`, had = known.get(key);
  if (had && Date.now() - had.at < 6 * 3_600_000) return had.d;
  const ask = async (fresh: boolean) => fetch(`${api()}/courier/serviceability/?${new URLSearchParams({ pickup_postcode: v.pickup, delivery_postcode: pin, weight: v.weight, cod: "0" })}`, { headers: { authorization: `Bearer ${await shiprocketToken(v, fresh)}` }, signal: AbortSignal.timeout(12_000) });
  let r = await ask(false); if (r.status === 401) r = await ask(true);
  const j = (await r.json().catch(() => ({}))) as { status?: number; data?: { available_courier_companies?: { estimated_delivery_days?: string | number }[] } };
  if (!r.ok) throw new Error(`Shiprocket did not answer (${r.status}).`);
  const l = j.data?.available_courier_companies ?? [], days = l.map((c) => Number(c.estimated_delivery_days)).filter((n) => n > 0);
  if (!l.length && j.status !== 404 && !j.data) return null;
  const d = { served: l.length > 0, days: days.length ? Math.min(...days) : null };
  if (known.size > 5000) known.clear();
  known.set(key, { at: Date.now(), d });
  return d;
}
