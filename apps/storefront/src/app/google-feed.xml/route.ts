/** The product feed for Google Merchant Center, on the website's own address. Switched on in the admin under Integrations. */
// Too big for the website's own cache. The shop server and Google cache it for an hour instead.
export const dynamic = "force-dynamic";
export async function GET() {
  const r = await fetch(`${process.env.MEDUSA_URL || process.env.NEXT_PUBLIC_MEDUSA_URL}/store/google-feed`, { headers: { "x-publishable-api-key": process.env.NEXT_PUBLIC_MEDUSA_KEY ?? "" }, cache: "no-store" }).catch(() => null);
  if (!r?.ok) return new Response("Not found", { status: 404, headers: { "cache-control": "no-store" } });
  return new Response(await r.text(), { headers: { "content-type": "application/xml; charset=utf-8", "cache-control": "public, max-age=3600" } });
}
