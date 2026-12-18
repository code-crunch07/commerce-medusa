import { getCatalogue, toCard } from "@/lib/catalogue";
/** Details of up to four products, for the compare page. */
export async function GET(req: Request) {
  const { byId } = await getCatalogue(), ids = (new URL(req.url).searchParams.get("ids") ?? "").split(",").slice(0, 4);
  return Response.json(ids.map((i) => byId.get(i)).filter((p) => !!p).map((p) => ({ card: toCard(p), specs: p.specs, worksWith: p.worksWith, warranty: p.warranty, inBox: p.inBox })));
}
