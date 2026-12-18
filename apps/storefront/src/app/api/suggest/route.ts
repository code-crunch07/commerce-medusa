import { byRank, getCatalogue, sellable, toCard } from "@/lib/catalogue";
import { search } from "@/lib/search";

export async function GET(req: Request) {
  const g = new URL(req.url).searchParams, { products } = await getCatalogue(), setup = g.get("setup");
  let l = setup ? products.filter((p) => p.tags.includes(setup) && sellable(p)).sort(byRank) : search(products, g.get("q") ?? "").results;
  if (g.get("stock")) l = l.filter((p) => !p.soldOut);
  return Response.json({ count: l.length, items: l.slice(0, 6).map(toCard) });
}
