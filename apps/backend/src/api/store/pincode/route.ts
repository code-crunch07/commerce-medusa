import type { MedusaRequest, MedusaResponse } from "@medusajs/framework/http";
import { invalid } from "../../../lib/fields";

type Place = { city: string; state: string } | null;
const seen = new Map<string, Place>();
/** Town and state for a pincode, from India Post's public directory (via api.postalpincode.in). Only the pincode is sent. Null when unknown or the service is down. */
export async function GET(req: MedusaRequest, res: MedusaResponse) {
  const pin = String(req.query.pin ?? "");
  if (!/^[1-9]\d{5}$/.test(pin)) throw invalid("Enter a valid 6-digit pincode.");
  if (!seen.has(pin)) {
    const place = await fetch(`https://api.postalpincode.in/pincode/${pin}`, { signal: AbortSignal.timeout(4000) }).then((r) => (r.ok ? r.json() : null)).then((j: any) => {
      const p = j?.[0]?.Status === "Success" ? j[0].PostOffice?.[0] : null, clean = (s: unknown) => String(s ?? "").trim().slice(0, 60);
      return p?.District && p?.State ? { city: clean(p.District), state: clean(p.State) } : null;
    }).catch(() => undefined);
    if (place === undefined) return void res.json({ place: null });
    if (seen.size > 20_000) seen.clear();
    seen.set(pin, place);
  }
  res.set("cache-control", "public, max-age=86400").json({ place: seen.get(pin) });
}
