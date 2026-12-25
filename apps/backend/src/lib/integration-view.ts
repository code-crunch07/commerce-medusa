import { storeUrl } from "./emails";
import { sign } from "./extras";
import { type Def, valuesOf } from "./integrations";

const backend = () => (process.env.BACKEND_URL || (process.env.ADMIN_URL || "http://localhost:9000/app").replace(/\/app\/?$/, "")).replace(/\/+$/, "");
/** What the admin page may see. A saved secret never leaves the server: only that it is there. */
export async function view(d: Def) {
  let x: Awaited<ReturnType<typeof valuesOf>>, broken = false;
  try { x = await valuesOf(d.key); } catch { broken = true; x = { saved: true, enabled: false, values: {} }; }
  return {
    key: d.key, name: d.name, group: d.group, about: d.about, help: d.help, steps: d.steps, test: !!d.test, enabled: x.enabled, saved: x.saved, broken, from_env: !x.saved && x.enabled && !d.on,
    address: d.key === "razorpay" ? `${backend()}/hooks/payment/razorpay_razorpay` : d.key === "google" ? `${storeUrl()}/api/google/callback` : d.key === "whatsapp" ? `${backend()}/whatsapp` : null, verify: d.key === "whatsapp" ? sign("whatsapp", "verify") : null,
    fields: d.fields.map((f) => ({ key: f.key, label: f.label, secret: !!f.secret, hint: f.hint ?? "", optional: !!f.optional, options: f.options ?? null, value: f.secret ? "" : x.values[f.key] ?? "", has: !!x.values[f.key] })),
    mode: d.key === "razorpay" && x.values.key_id ? (x.values.key_id.startsWith("rzp_live_") ? "Live payments" : "Test mode") : null,
  };
}
