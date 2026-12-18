import { medusa } from "@/lib/session";

export async function GET(_: Request, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params; if (!/^order_[A-Za-z0-9]{20,40}$/.test(id)) return Response.json({ message: "Not found." }, { status: 404 });
  try {
    const r = await medusa(`/store/invoice/${id}`);
    if (!r.ok) return Response.json({ message: (await r.json().catch(() => ({}))).message ?? "We could not make the invoice." }, { status: r.status });
    return new Response(r.body, { headers: { "content-type": "application/pdf", "content-disposition": r.headers.get("content-disposition") ?? "attachment", "cache-control": "private, no-store", "x-robots-tag": "noindex" } });
  } catch { return Response.json({ message: "Something went wrong. Please try again." }, { status: 502 }); }
}
