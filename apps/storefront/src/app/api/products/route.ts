import { getCatalogue, toCard } from "@/lib/catalogue";
/** Product cards by our own ids, or by Medusa's id for a cart line */
export async function GET(req: Request) {
  const { byId, products } = await getCatalogue(), g = new URL(req.url).searchParams, pid = g.get("pid");
  if (pid) return Response.json(products.filter((p) => p.pid === pid).map(toCard));
  const ids = (g.get("ids") ?? "").split(",").slice(0, 100);
  return Response.json(ids.map((i) => byId.get(i)).filter((p) => !!p).map(toCard));
}
