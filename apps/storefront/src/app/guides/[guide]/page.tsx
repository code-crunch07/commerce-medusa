import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Card } from "@/components/card";
import { GuideCheck } from "@/components/guide-check";
import { Crumb } from "@/components/ui";
import { byRank, getCatalogue, sellable, toCard } from "@/lib/catalogue";
import { getDetails } from "@/lib/menus";
import { kindOf } from "@/lib/details";
import { SizeFinder } from "@/components/size-finder";
import { RingSizer } from "@/components/ring-sizer";
import { guidesOf } from "@/lib/format";
import { guideChecks } from "@/lib/guide-checks";
type Props = { params: Promise<{ guide: string }> };
export const revalidate = 60;
const all = async () => guidesOf((await getDetails()).type);
export const generateStaticParams = async () => Object.keys(await all()).map((guide) => ({ guide }));
export async function generateMetadata({ params }: Props): Promise<Metadata> { const g = (await all())[(await params).guide]; return { title: g?.title, description: g?.intro }; }
const id = (t: string) => "g-" + t.toLowerCase().replace(/[^a-z0-9]+/g, "-");
export default async function Page({ params }: Props) {
  const k = (await params).guide, shop = await getDetails(), GUIDES = guidesOf(shop.type), g = Object.hasOwn(GUIDES, k) ? GUIDES[k] : undefined; if (!g) notFound();
  const { products, categories } = await getCatalogue(), c = kindOf(shop).resolution ? guideChecks(products)[k] : undefined, first = c?.title ?? (k === "ring-size" || k === "size-chart" ? "Find your size" : ""), heads = [...g.html.matchAll(/<h2>(.*?)<\/h2>/g)].map((m) => m[1]);
  const html = g.html.replace(/<h2>(.*?)<\/h2>/g, (_, t) => `<h2 id="${id(t)}">${t}</h2>`).replace(/<table>/g, '<div class="tw"><table>').replace(/<\/table>/g, "</table></div>");
  return <><Crumb items={[["Guides", "/guides"], [g.title]]} /><div className="w gp"><div><header className="gt"><h1 className={/(^|\s)[a-z][A-Z]/.test(g.title) ? "asis" : undefined}>{g.title}</h1><p>{g.intro}</p></header>
    {c && <GuideCheck title={c.title} questions={c.questions} answers={Object.fromEntries(Object.entries(c.answers).map(([x, a]) => [x, { ...a, products: a.products.map(toCard) }]))} />}{k === "ring-size" && <section className="bx1 rsz" aria-labelledby="ckh"><h2 id="ckh">Find your size</h2><RingSizer /></section>}{k === "size-chart" && <SizeFinder />}<article className="prose" dangerouslySetInnerHTML={{ __html: html }} /></div>
    <aside className="gs"><nav aria-label="On this page"><b>On this page</b>{first && <a href="#ckh">{first}</a>}{heads.map((t) => <a key={t} href={`#${id(t)}`}>{t}</a>)}</nav><div className="ng2"><b>Other guides</b>{Object.entries(GUIDES).filter(([x]) => x !== k).map(([x, o]) => <Link key={x} href={`/guides/${x}`}>{o.title}</Link>)}</div></aside></div>
    <section className="tint"><div className="w"><div className="hd"><h2>Popular in {categories.find((x) => x.handle === g.category)?.name}</h2><Link className="lk" href={`/categories/${g.category}`}>View all</Link></div><div className="grid">{products.filter((p) => p.category === g.category && sellable(p)).sort(byRank).slice(0, 4).map((p) => <Card key={p.id} p={toCard(p)} />)}</div></div></section></>;
}
