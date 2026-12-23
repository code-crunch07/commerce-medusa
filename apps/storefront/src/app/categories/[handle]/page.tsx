import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { Listing } from "@/components/listing";
import { getCatalogue } from "@/lib/catalogue";
import { one, type Params } from "@/lib/listing";

type Props = { params: Promise<{ handle: string }>; searchParams: Promise<Params> };
const get = async (p: Props) => { const { handle } = await p.params, c = await getCatalogue(); return { ...c, c: c.categories.find((x) => x.handle === handle) }; };
export async function generateMetadata(p: Props): Promise<Metadata> {
  const { c } = await get(p), sub = one((await p.searchParams).sub);
  return c ? { title: sub ? `${sub}, ${c.name}` : c.name, description: c.description, alternates: { canonical: `/categories/${c.handle}${sub ? `?sub=${encodeURIComponent(sub)}` : ""}` } } : {};
}
export default async function Page(p: Props) {
  const { c, products, categories } = await get(p);
  if (!c) notFound();
  const l = products.filter((x) => x.category === c.handle), params = await p.searchParams, sub = one(params.sub);
  // A link to a product type that was renamed or deleted opens the whole category.
  return <Listing products={l} all={products} categories={categories} params={sub && !l.some((x) => x.type === sub) ? { ...params, sub: undefined } : params} title={c.name} text={c.description} category={c.handle} crumbs={[[c.name]]} />;
}
