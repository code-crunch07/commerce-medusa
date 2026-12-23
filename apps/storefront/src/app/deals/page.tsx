import Link from "next/link";
import { CopyCode } from "@/components/home-parts";
import { Listing } from "@/components/listing";
import { SetButton } from "@/components/listing-parts";
import { Icon, Photo } from "@/components/ui";
import { getCatalogue, sellable } from "@/lib/catalogue";
import { kindOf } from "@/lib/details";
import { rs } from "@/lib/format";
import { getDetails } from "@/lib/menus";
import type { Params } from "@/lib/listing";

export const metadata = { title: "Deals", alternates: { canonical: "/deals" } };
export default async function Page({ searchParams }: { searchParams: Promise<Params> }) {
  const { products, categories } = await getCatalogue(), details = await getDetails(), { offer } = details, kind = kindOf(details), base = products.filter((p) => p.best >= kind.deal), steps = kind.steps.filter((v) => base.some((p) => p.best >= +v));
  const big = base.filter((p) => p.off && sellable(p)).sort((a, b) => b.mrp - b.lo - (a.mrp - a.lo)).slice(0, 3);
  return <Listing products={base} categories={categories} params={await searchParams} title="Deals" crumbs={[["Deals"]]} strip="categories" discounts={steps}
    head={(f) => <><section className="dlh"><div className="w"><div><h1>Deals</h1><p>{base.length} products with at least one option {kind.deal}% or more below MRP.</p>{offer && <div className="cpc"><Icon n="tag" /><span>Use code <b>{offer.code}</b> for {offer.text}</span><CopyCode link code={offer.code} /></div>}</div><div className="dof" role="group" aria-label="Discount">{steps.map((v) => <SetButton key={v} set={{ off: f.off.includes(v) ? "" : v }} aria-pressed={f.off.includes(v)}><b>{v}%</b><span>off or more</span><small>{base.filter((p) => p.best >= +v).length} products</small></SetButton>)}</div></div></section><div className="ptop" /></>}
    intro={big.length > 0 && <div className="w"><h2 className="rt" style={{ marginTop: 0 }}>Biggest savings in rupees</h2><div className="sp3">{big.map((p) => <Link key={p.id} href={`/products/${p.handle}`}><div><Photo src={p.image} /></div><span><em>Save {rs(p.mrp - p.lo)}</em><b>{p.name}</b><span><strong>{rs(p.lo)}</strong> <s>{rs(p.mrp)}</s> {p.off}% off</span></span></Link>)}</div><h2 className="rt">All deals</h2></div>} />;
}
