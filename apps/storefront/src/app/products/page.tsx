import type { Metadata } from "next";
import { Listing } from "@/components/listing";
import { getCatalogue } from "@/lib/catalogue";
import { one, type Params } from "@/lib/listing";
import { connections } from "@/lib/search";

type Props = { searchParams: Promise<Params> };
const name = (g: Params) => { const s = one(g.setup); return one(g.from) && one(g.to) ? `${one(g.from)} to ${one(g.to)}` : s && !s.includes(",") ? s : "All products"; };
export async function generateMetadata({ searchParams }: Props): Promise<Metadata> {
  const g = await searchParams, pair = one(g.from) && one(g.to) ? `?from=${encodeURIComponent(one(g.from))}&to=${encodeURIComponent(one(g.to))}` : "";
  return { title: name(g), alternates: { canonical: "/products" + pair } };
}
export default async function Page({ searchParams }: Props) {
  const g = await searchParams, { products, categories } = await getCatalogue(), l = connections(products)[one(g.from)]?.[one(g.to)];
  const t = l ? name(g) : name({ setup: g.setup });
  return <Listing products={l ?? products} categories={categories} params={g} title={t} text={l && "Adapters, cables and converters for this connection. Check the direction before you buy."} crumbs={l ? [["All products", "/products"], [t]] : [["All products"]]} />;
}
