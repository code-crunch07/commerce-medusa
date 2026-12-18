import { cookies } from "next/headers";
import { createFor } from "@/lib/new-customer";
import { claims, medusa, setSession } from "@/lib/session";

const site = process.env.NEXT_PUBLIC_SITE_URL!;
export async function GET(req: Request) {
  const q = new URL(req.url).searchParams, c = await cookies(), state = c.get("etzin_g")?.value, next = c.get("etzin_gn")?.value === "/checkout" ? "/checkout" : "/account";
  c.delete({ name: "etzin_g", path: "/api/google" }); c.delete({ name: "etzin_gn", path: "/api/google" });
  const end = (why: string) => Response.redirect(`${site}/account?login=${why}`, 303);
  if (q.get("error")) return end("cancelled");
  if (!state || q.get("state") !== state || !q.get("code")) return end("failed");
  try {
    const r = await medusa(`/auth/customer/google/callback?${new URLSearchParams({ code: q.get("code")!, state })}`);
    if (!r.ok) return end("failed");
    let token = (await r.json()).token as string; const t = claims(token) as { actor_id?: string; user_metadata?: { email?: string; given_name?: string; family_name?: string; name?: string } };
    if (!t.actor_id) {
      const m = t.user_metadata ?? {}; if (!m.email) return end("failed");
      const n = await createFor(token, { email: m.email.toLowerCase(), first_name: m.given_name ?? m.name ?? "", last_name: m.family_name ?? "" });
      if ("error" in n) return end(n.error); token = n.token;
    }
    await setSession(token);
    return Response.redirect(`${site}/account?login=ok${next === "/checkout" ? "&next=/checkout" : ""}`, 303);
  } catch { return end("failed"); }
}
