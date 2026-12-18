import type { Metadata } from "next";
import Form from "next/form";
import Link from "next/link";
import { Card } from "@/components/card";
import { CategoryTiles, Listing } from "@/components/listing";
import { Crumb, Icon } from "@/components/ui";
import { byRank, getCatalogue, sellable, toCard } from "@/lib/catalogue";
import { CATEGORY_GUIDE, GUIDES, plural, qs } from "@/lib/format";
import { one, type Params } from "@/lib/listing";
import { askedConnection, connections, exactDirection, search } from "@/lib/search";
import { AskUs } from "@/components/details";

type Props = { searchParams: Promise<Params> };
export async function generateMetadata({ searchParams }: Props): Promise<Metadata> { const s = one((await searchParams).q); return { title: s ? `${s} search` : "Search", robots: { index: false } }; }
const POPULAR = ["HDMI switch", "USB-C hub", "HDMI to VGA", "Toslink cable", "Capture card", "KVM switch", "HDMI splitter", "Digital microscope"];
const HELP_LINKS: [RegExp, string, string][] = [[/return|replace/i, "/help/returns", "How to return an item"], [/refund/i, "/help/returns", "How long does a refund take?"], [/gst|invoice/i, "/help/payments", "GST invoices"], [/track|where.*order/i, "/track", "How do I track my order?"], [/deliver|shipping|arrive/i, "/help/shipping", "When will my order arrive?"], [/bulk|wholesale/i, "/business", "Can I place a bulk order?"]];

export default async function Page({ searchParams }: Props) {
  const g = await searchParams, s = one(g.q).trim().slice(0, 120), { products, categories } = await getCatalogue();
  const chips = <div className="tabs">{POPULAR.map((t) => <Link key={t} className="chip" href={`/search${qs({ q: t })}`}>{t}</Link>)}</div>;
  const rest = <><h2 className="rt">Browse by category</h2><CategoryTiles products={products} categories={categories} /><h2 className="rt">Popular products</h2><div className="grid">{products.filter(sellable).sort(byRank).slice(0, 4).map((p) => <Card key={p.id} p={toCard(p)} />)}</div></>;
  if (!s) return <><section className="hh1"><div className="w"><h1>What are you looking for?</h1><Form className="hs1" action="/search"><Icon n="search" /><input type="search" name="q" required aria-label="Search products" placeholder="Search by product or port" autoComplete="off" /><button className="btn g">Search</button></Form></div></section><div className="w page"><h2 className="rt" style={{ marginTop: 0 }}>Popular searches</h2>{chips}{rest}</div></>;
  const { results, corrected } = search(products, s), used = corrected || s, pairs = connections(products), pair = askedConnection(pairs, used);
  const exact = new Set(pair ? exactDirection(pairs, ...pair) : []), list = [...results.filter((p) => exact.has(p)), ...results.filter((p) => !exact.has(p))];
  const main = categories.map((c) => ({ c, n: list.filter((p) => p.category === c.handle).length })).sort((a, b) => b.n - a.n)[0], strong = list.length > 0 && main.n / list.length >= 0.5 ? main.c : null;
  const help = HELP_LINKS.find(([r]) => r.test(s)), guide = pair ? "adapter-direction" : strong ? CATEGORY_GUIDE[strong.handle] : "";
  const links = [help && ["chat", help[1], "Help", help[2]], pair && ["right", `/products${qs({ from: pair[0], to: pair[1] })}`, "Exact connection", `${pair[0]} to ${pair[1]}, ${plural(pairs[pair[0]][pair[1]].length, "product")}`], guide && ["zoom", `/guides/${guide}`, "Buying guide", GUIDES[guide].title], strong && ["grid", `/categories/${strong.handle}`, "Category", `All ${products.filter((p) => p.category === strong.handle).length} in ${strong.name}`]].filter((x): x is string[] => !!x).slice(0, 3);
  return <Listing key={s} products={list} categories={categories} params={g} title="Search" crumbs={[["Search"]]} keepOrder strip="types"
    head={() => <><Crumb items={[["Search"]]} /><div className="w lh2"><div><h1>{list.length ? `Results for “${used}”` : `No results for “${s}”`}</h1>{corrected ? <p>You typed “{s}”. We corrected the spelling.</p> : !list.length && <p>Check the spelling, use fewer words, or search by port name such as HDMI, USB-C or VGA.</p>}</div></div>
      {links.length > 0 && <div className="w"><div className="sx">{links.map(([i, h, t, d]) => <Link key={t} href={h}><Icon n={i} /><span>{t}<b>{d}</b></span><Icon n="right" /></Link>)}</div></div>}</>}
    none={<div className="w" style={{ paddingBottom: 64 }}><h2 className="rt" style={{ marginTop: 8 }}>Try a popular search</h2>{chips}<AskUs style={{ margin: "32px 0" }} ask={`Hi Etzin, I am looking for: ${s}`} title="Ask us to find it" text="Send your search to us on WhatsApp" />{rest}</div>} />;
}
