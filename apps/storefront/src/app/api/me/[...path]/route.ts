import { getSession, medusa, sameSite, setSession } from "@/lib/session";

/* Passes a signed-in customer's own requests to Medusa. Nothing outside this list gets through. */
const ID = "[A-Za-z0-9_]+";
const ALLOWED: [string, RegExp][] = [
  ["GET", /^customers\/me$/], ["POST", /^customers\/me$/], ["POST", /^customers\/me\/addresses$/], ["POST", new RegExp(`^customers/me/addresses/${ID}$`)], ["DELETE", new RegExp(`^customers/me/addresses/${ID}$`)],
  ["GET", /^orders$/], ["POST", /^reviews$/], ["GET", /^reviews\/mine$/], ["GET", /^return-requests$/], ["POST", /^return-requests$/], ["POST", /^my-order$/], ["GET", /^points$/], ["POST", /^points$/], ["POST", new RegExp(`^carts/${ID}/customer$`)],
];
async function handle(req: Request, { params }: { params: Promise<{ path: string[] }> }) {
  const path = (await params).path.join("/");
  if (!ALLOWED.some(([m, r]) => m === req.method && r.test(path))) return Response.json({ message: "Not found." }, { status: 404 });
  if (req.method !== "GET" && !sameSite(req)) return Response.json({ message: "Not allowed." }, { status: 403 });
  const token = await getSession(); if (!token) return Response.json({ message: "Not signed in." }, { status: 401 });
  try {
    const r = await medusa(`/store/${path}${new URL(req.url).search}`, { method: req.method, token, body: req.method === "POST" ? (await req.text()) || "{}" : undefined });
    if (r.status === 401) await setSession(null);
    return new Response(await r.text(), { status: r.status, headers: { "content-type": "application/json", "cache-control": "no-store" } });
  } catch { return Response.json({ message: "Something went wrong. Please try again." }, { status: 502 }); }
}
export { handle as DELETE, handle as GET, handle as POST };
