import type { AuthenticatedMedusaRequest, MedusaResponse } from "@medusajs/framework/http";
import { invalid } from "../../../../../lib/fields";
import { base, valuesOf } from "../../../../../lib/integrations";
import { shiprocketToken } from "../../../../../lib/shiprocket";
import { checkWhatsApp } from "../../../../../lib/whatsapp";
import { claude, MODEL, problem } from "../../../../../lib/write-product";

/** Checks the saved keys with the service itself. Nothing is charged and no message is sent. */
export async function POST(req: AuthenticatedMedusaRequest, res: MedusaResponse) {
  const { values: v } = await valuesOf(req.params.key), get = (url: string, headers: Record<string, string>) => fetch(url, { headers, signal: AbortSignal.timeout(15_000) }).catch(() => { throw invalid("No answer from the service. Try again in a minute."); });
  if (req.params.key === "razorpay" && v.key_id && v.key_secret) {
    const r = await get(`${base("RAZORPAY_API_URL", "https://api.razorpay.com")}/v1/orders?count=1`, { authorization: "Basic " + Buffer.from(`${v.key_id}:${v.key_secret}`).toString("base64") });
    if (!r.ok) throw invalid(r.status === 401 ? "Razorpay did not accept these keys. Copy both again." : `Razorpay answered with an error (${r.status}).`);
    return void res.json({ message: "Razorpay accepted your keys." });
  }
  if (req.params.key === "brevo" && v.api_key && v.from) {
    const r = await get(`${base("BREVO_API_URL", "https://api.brevo.com")}/v3/senders`, { "api-key": v.api_key, accept: "application/json" });
    if (!r.ok) throw invalid(r.status === 401 ? "Brevo did not accept this key. Copy it again." : `Brevo answered with an error (${r.status}).`);
    const { senders = [] } = (await r.json().catch(() => ({}))) as { senders?: { email: string; active: boolean }[] };
    if (!senders.some((s) => s.active && s.email.toLowerCase() === v.from.toLowerCase())) throw invalid(`The key works, but ${v.from} is not a verified sender in Brevo yet.`);
    return void res.json({ message: "Brevo accepted your key and sender." });
  }
  if (req.params.key === "shiprocket" && v.email && v.password) {
    try { await shiprocketToken(v, true); } catch (e) { throw invalid(`Shiprocket: ${(e as Error).message}`); }
    return void res.json({ message: "Shiprocket accepted your login." });
  }
  if (req.params.key === "claude" && v.api_key) {
    await claude(v.api_key).models.retrieve(MODEL).catch((e) => { throw problem(e); });
    return void res.json({ message: "Claude accepted your key." });
  }
  if (req.params.key === "whatsapp" && v.token && v.app_secret) return void res.json({ message: await checkWhatsApp(v) });
  throw invalid("Save your details first.");
}
