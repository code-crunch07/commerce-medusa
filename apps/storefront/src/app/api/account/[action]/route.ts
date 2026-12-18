import { cookies } from "next/headers";
import { createFor } from "@/lib/new-customer";
import { claims, medusa, sameSite, setSession } from "@/lib/session";

const say = (message: string, status: number) => Response.json({ message }, { status });
const WRONG = "That email and password do not match.", BUSY = "Something went wrong. Please try again.", EXPIRED = "This link has expired or was already used.", EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;

export async function POST(req: Request, { params }: { params: Promise<{ action: string }> }) {
  if (!sameSite(req)) return say("Not allowed.", 403);
  const { action } = await params;
  if (action === "logout") { await setSession(null); return Response.json({}); }
  if (action === "forgot" || action === "reset") return recover(action, await req.json().catch(() => ({})));
  if (action === "otp") return code(await req.json().catch(() => ({})));
  if (action === "otp-new") return finish(await req.json().catch(() => ({})));
  if (action !== "login" && action !== "signup") return say("Not found.", 404);
  const b = await req.json().catch(() => ({})) as Record<string, unknown>;
  const email = String(b.email ?? "").trim().toLowerCase(), password = String(b.password ?? ""), name = String(b.name ?? "").trim().slice(0, 120);
  if (!EMAIL.test(email) || !password || password.length > 200) return say("Enter your email and password.", 400);
  const body = JSON.stringify({ email, password });
  try {
    const login = () => medusa("/auth/customer/emailpass", { method: "POST", body });
    let token = "";
    if (action === "signup") {
      if (password.length < 8) return say("Use at least 8 characters for your password.", 400);
      if (!name) return say("Enter your name.", 400);
      const r = await medusa("/auth/customer/emailpass/register", { method: "POST", body });
      if (r.ok) token = (await r.json()).token;
      else if (r.status === 401) {
        // The email is already known. With the right password, finish a half-made account or sign in.
        const l = await login();
        if (!l.ok) return l.status === 429 ? say("Too many attempts. Try again in 15 minutes.", 429) : say("An account with this email already exists. Log in instead.", 409);
        token = (await l.json()).token;
      } else return say(BUSY, 502);
      if (!claims(token).actor_id) {
        const [first_name, ...rest] = name.split(/\s+/);
        const c = await medusa("/store/customers", { method: "POST", token, body: JSON.stringify({ email, first_name, last_name: rest.join(" ") }) });
        if (!c.ok) return say(BUSY, 502);
      }
    }
    const r = await login();
    if (r.status === 429) return say("Too many attempts. Try again in 15 minutes.", 429);
    if (!r.ok) return r.status < 500 ? say(WRONG, 401) : say(BUSY, 502);
    token = (await r.json()).token;
    if (!token || !claims(token).actor_id) return say("There is no customer account with this email yet. Create one to continue.", 404);
    await setSession(token);
    return Response.json({});
  } catch { return say(BUSY, 502); }
}

async function recover(action: "forgot" | "reset", b: Record<string, unknown>) {
  try {
    if (action === "forgot") {
      const identifier = String(b.email ?? "").trim().toLowerCase();
      if (!EMAIL.test(identifier)) return say("Enter a valid email address.", 400);
      const r = await medusa("/auth/customer/emailpass/reset-password", { method: "POST", body: JSON.stringify({ identifier }) });
      // The same answer whether or not the account exists, so this form cannot be used to look people up.
      return r.ok ? Response.json({}) : r.status === 429 ? say("We have already sent a few emails to this address. Check your spam folder, or try again in 15 minutes.", 429) : say(BUSY, 502);
    }
    const token = String(b.token ?? ""), password = String(b.password ?? ""), email = claims(token).entity_id;
    if (password.length < 8 || password.length > 200) return say("Use at least 8 characters for your password.", 400);
    if (!email) return say(EXPIRED, 410);
    const r = await medusa("/auth/customer/emailpass/update", { method: "POST", token, body: JSON.stringify({ password }) });
    if (!r.ok) return r.status < 500 ? say(EXPIRED, 410) : say(BUSY, 502);
    const l = await medusa("/auth/customer/emailpass", { method: "POST", body: JSON.stringify({ email, password }) }).catch(() => null), session = l?.ok ? (await l.json()).token as string : "";
    if (!session || !claims(session).actor_id) return say("Your password is changed. Log in to continue.", 409);
    await setSession(session);
    return Response.json({});
  } catch { return say(BUSY, 502); }
}

/* Login with a mobile code. A new number still needs a name and email, so its half-made login waits in a protected cookie for that step. */
const NEW = "etzin_new";
async function code(b: Record<string, unknown>) {
  const phone = String(b.phone ?? ""), otp = String(b.code ?? "");
  if (!/^[6-9]\d{9}$/.test(phone) || (otp && !/^\d{6}$/.test(otp))) return say("Check the number and code.", 400);
  try {
    const r = await medusa("/auth/customer/otp", { method: "POST", body: JSON.stringify({ phone, ...(otp ? { code: otp } : {}) }) }), j = await r.json().catch(() => ({}));
    if (r.status === 429) return say("Too many attempts. Try again in 15 minutes.", 429);
    if (!r.ok) return r.status < 500 ? say(j.message || BUSY, 400) : say(BUSY, 502);
    if (!otp) return Response.json({});
    if (!j.token) return say(BUSY, 502);
    if (claims(j.token).actor_id) { await setSession(j.token); return Response.json({}); }
    (await cookies()).set(NEW, j.token, { httpOnly: true, sameSite: "strict", secure: process.env.NODE_ENV === "production" && process.env.NEXT_PUBLIC_SITE_URL!.startsWith("https"), path: "/api/account", maxAge: 1800 });
    return Response.json({ more: true });
  } catch { return say(BUSY, 502); }
}
async function finish(b: Record<string, unknown>) {
  const c = await cookies(), token = c.get(NEW)?.value, email = String(b.email ?? "").trim().toLowerCase(), name = String(b.name ?? "").trim().slice(0, 120), phone = token ? claims(token) as { user_metadata?: { phone?: string } } : null;
  if (!token) return say("This took too long. Ask for a new code.", 400);
  if (!EMAIL.test(email) || !name) return say("Enter your name and email.", 400);
  const [first_name, ...rest] = name.split(/\s+/);
  try {
    const r = await createFor(token, { email, first_name, last_name: rest.join(" "), ...(phone?.user_metadata?.phone ? { phone: `+91${phone.user_metadata.phone}` } : {}) });
    if ("error" in r) return r.error === "exists" ? say("There is already an account with this email. Log in with your password, or use another email.", 409) : say(BUSY, 502);
    c.delete({ name: NEW, path: "/api/account" }); await setSession(r.token);
    return Response.json({});
  } catch { return say(BUSY, 502); }
}
