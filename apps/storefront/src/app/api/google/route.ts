import { cookies } from "next/headers";
import { medusa } from "@/lib/session";

const site = process.env.NEXT_PUBLIC_SITE_URL!;
/** Sends the visitor to Google. The state is also kept in a cookie, so only the browser that started can finish. */
export async function GET(req: Request) {
  try {
    const r = await medusa("/auth/customer/google", { method: "POST", body: "{}" }), { location } = r.ok ? await r.json() : { location: "" }, state = location ? new URL(location).searchParams.get("state") : null;
    if (!state) throw 0;
    const c = await cookies(), o = { httpOnly: true, sameSite: "lax" as const, secure: site.startsWith("https"), path: "/api/google", maxAge: 900 };
    c.set("etzin_g", state, o); c.set("etzin_gn", new URL(req.url).searchParams.get("next") === "/checkout" ? "/checkout" : "/account", o);
    return Response.redirect(location, 303);
  } catch { return Response.redirect(`${site}/account?login=failed`, 303); }
}
