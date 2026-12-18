import { byRank, getCatalogue, sellable, toCard } from "@/lib/catalogue";

/** Small extras that suit the same setup as what is in the cart */
export async function GET(req: Request) {
  const g = new URL(req.url).searchParams, ids = new Set((g.get("ids") ?? "").split(",")), { products } = await getCatalogue();
  const tags = new Set(products.filter((p) => ids.has(p.pid)).flatMap((p) => p.tags)), seen = new Set<string>();
  const l = products.filter((p) => sellable(p) && !ids.has(p.pid) && p.options < 2 && p.lo <= 2000 && p.tags.some((t) => tags.has(t))).sort(byRank).filter((p) => !seen.has(p.type) && seen.add(p.type));
  return Response.json(l.slice(0, g.get("n") === "4" ? 4 : 2).map(toCard));
}
