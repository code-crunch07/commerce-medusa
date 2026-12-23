import Link from "next/link";
import { PriceLine } from "@/components/card";
import { Listing } from "@/components/listing";
import { Photo } from "@/components/ui";
import { getCatalogue, sellable, toCard } from "@/lib/catalogue";
import { kindOf } from "@/lib/details";
import { getDetails } from "@/lib/menus";
import type { Params } from "@/lib/listing";

export const metadata = { title: "New arrivals", alternates: { canonical: "/new" } };
export default async function Page({ searchParams }: { searchParams: Promise<Params> }) {
  const { fresh } = kindOf(await getDetails()), { products, categories } = await getCatalogue(), base = [...products].sort((a, b) => +b.isNew - +a.isNew || b.listed.localeCompare(a.listed)).slice(0, 48), seen = new Set<string>();
  const top = base.filter(sellable).filter((p) => !seen.has(p.category) && seen.add(p.category)).slice(0, 3);
  return <Listing products={base} categories={categories} params={await searchParams} title="New arrivals" crumbs={[["New arrivals"]]} keepOrder firstSort="Newest first" strip="categories"
    head={() => <><section className="nwh"><div className="w"><div><h1>New arrivals</h1><p>The {base.length} products we added most recently, {fresh}.</p><Link className="btn g" href="/products">Shop all {products.length} products</Link></div><div className="nw3">{top.map((p) => <Link key={p.id} href={`/products/${p.handle}`}><div><Photo src={p.image} /></div><b>{p.name}</b><span><PriceLine p={toCard(p)} /></span></Link>)}</div></div></section><div className="ptop" /></>} />;
}
