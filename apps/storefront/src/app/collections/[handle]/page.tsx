import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { Listing } from "@/components/listing";
import { AskUs } from "@/components/details";
import { getCatalogue } from "@/lib/catalogue";
import type { Params } from "@/lib/listing";

/** A hand-picked group of products, set under Collections in the admin. */
type Props = { params: Promise<{ handle: string }>; searchParams: Promise<Params> };
const get = async (p: Props) => { const { handle } = await p.params, c = await getCatalogue(); return { ...c, c: c.collections.find((x) => x.handle === handle) }; };
export async function generateMetadata(p: Props): Promise<Metadata> {
  const { c } = await get(p);
  return c ? { title: c.name, description: c.description || undefined, alternates: { canonical: `/collections/${c.handle}` } } : {};
}
export default async function Page(p: Props) {
  const { c, products, categories } = await get(p);
  if (!c) notFound();
  return <Listing products={products.filter((x) => x.collection === c.id)} categories={categories} params={await p.searchParams} title={c.name} text={c.description} crumbs={[[c.name]]}
    none={<div className="w"><AskUs title="Nothing here yet" text="Ask us on WhatsApp and we will help you find it" /></div>} />;
}
