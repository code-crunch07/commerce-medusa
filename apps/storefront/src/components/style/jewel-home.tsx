import Link from "next/link";
import { WaLink } from "../details";
import { byRank, sellable, toCard } from "@/lib/catalogue";
import type { Kind } from "@/lib/kind";
import { rs, sized } from "@/lib/format";
import type { Category, Product } from "@/lib/types";
import type { Slide } from "../home-parts";
import { BuildBanner, Shapes } from "./ring-parts";
import { SHAPES } from "./shapes";
import { Budget, Gifts, Hero, Loved, SetBuilder, Tile, type Moment, type Opening } from "./jewel-parts";
import { Part, Styled } from "./shared";

/* eslint-disable @next/next/no-img-element */
const MOSAIC = [["x-b1"], ["x-b1", "x-b1"], ["x-b1", "x-b2", "x-b2"], ["x-b1", "x-b2", "", ""], ["x-b1", "x-b2", "", "", "x-b3 x-b4"], ["x-b1", "x-b2", "", "", "x-b3", "x-b3"]];
/** The homepage of the Jewellery design. Each part is made from the shop's own products, and is left out when there are too few for it. */
export function JewelHome({ products: P, categories, slides, kind, ring, extra }: { products: Product[]; categories: Category[]; slides: Slide[]; kind: Kind; ring: boolean; extra: React.ReactNode }) {
  const ranked = P.filter((p) => sellable(p) && p.image).sort(byRank), of = (c: string) => ranked.filter((p) => p.category === c), worn = (l: Product[]) => l.find((p) => p.image2)?.image2 ?? l[0]?.image ?? null;
  const cats = categories.map((c) => ({ handle: c.handle, name: c.name, short: c.short, n: P.filter((p) => p.category === c.handle).length, list: of(c.handle), image: worn(of(c.handle)) })).filter((c) => c.list.length);
  const mine: Opening[] = slides.filter((s) => s.images[0]?.src).slice(0, 3).map((s) => ({ id: s.id, label: s.label, title: s.title, text: s.text, href: s.href, link: s.link, image: s.images[0].src! }));
  const opening = [...mine, ...cats.map((c) => ({ id: c.handle, label: c.short, title: c.name, text: kind.title, href: `/categories/${c.handle}`, link: `Shop ${c.short.toLowerCase()}`, image: c.image! }))].slice(0, Math.max(mine.length, 3));
  const slots = cats.slice(0, 4).map((c) => ({ name: c.short, list: c.list.slice(0, 5).map(toCard) }));
  const moments: Moment[] = kind.setups.map(([name, text]) => ({ name, text, list: ranked.filter((p) => p.tags.includes(name)).slice(0, 4).map(toCard) })).filter((m) => m.list.length > 3).slice(0, 5);
  const ms = ranked.filter((p) => /mangalsutra/i.test(`${p.name} ${p.type} ${p.categoryName}`)).slice(0, 3), many = ms.length > 2, byPrice = [...ranked].sort((a, b) => a.lo - b.lo);
  const range = byPrice.length > 160 ? byPrice.filter((_, i) => i % Math.ceil(byPrice.length / 160) === 0 || i === byPrice.length - 1) : byPrice;
  const shapes = SHAPES.map(([name, say]) => { const p = ranked.find((x) => /\bring\b/i.test(x.fullName) && new RegExp(`\\b${name}\\b`, "i").test(x.fullName)); return { name, say, p: p && toCard(p) }; }).filter((x) => ring || x.p), call = ranked.find((p) => p.image2 && !cats.some((c) => c.image === p.image2)) ?? ranked[0];
  return <Styled s="jewel">
    {opening.length > 0 ? <Hero slides={opening} /> : <h1 className="vh">{kind.title}</h1>}
    <Part k="wear">{cats.length > 1 && <section className="x-wrap"><div className="x-hd"><h2>Where Will You Wear It?</h2><Link className="x-lk" href="/products">See all jewellery</Link></div><nav className="x-ben" aria-label="Categories">{cats.slice(0, 6).map((c, i) => <Tile key={c.handle} c={c} k={MOSAIC[Math.min(cats.length, 6) - 1][i]} />)}</nav></section>}</Part>
    <Part k="build">{ring && <BuildBanner />}</Part>
    <Part k="set">{slots.length > 1 && <section className="x-set"><div className="x-wrap"><div className="x-hd"><div><h2>Put A Set Together</h2><p>Flick through each spot until it feels like you. Leave out anything you don’t need.</p></div></div><SetBuilder slots={slots} /></div></section>}</Part>
    <Part k="loved">{ranked.length > 3 && <Loved title="Most Loved" list={ranked.slice(0, 10).map(toCard)} />}</Part>
    <Part k="moment">{moments.length > 1 && <Gifts title="What Is The Occasion?" moments={moments} />}</Part>
    <Part k="mangal">{ms.length > 0 && <section className={`x-ms${many ? "" : " x-solo"}`} style={{ marginTop: "var(--x-gg)" }}><Link className="x-l x-shade" href={`/products/${ms[0].handle}`}><img src={sized((ms[0].image2 ?? ms[0].image)!, 1400)} alt="" loading="lazy" /><span>{ms[0].name}<small>{rs(ms[0].lo)}</small></span></Link>
      <div className="x-r"><div className="x-t"><h2>A Mangalsutra You Will Actually Wear</h2><p>Light enough for the office and right for the puja.</p><Link className="x-btn" href="/search?q=mangalsutra">Shop mangalsutra</Link></div>{many && <div className="x-two2">{ms.slice(1).map((p) => <Link key={p.id} className="x-shade" href={`/products/${p.handle}`}><img src={sized((p.image2 ?? p.image)!, 700)} alt="" loading="lazy" /><span>{p.name}<small>{rs(p.lo)}</small></span></Link>)}</div>}</div></section>}</Part>
    <Part k="budget">{range.length > 7 && <Budget list={range.map(toCard)} />}</Part>
    <Part k="shape">{shapes.length > 2 && <Shapes list={shapes} ring={ring} />}</Part>
    <Part k="extra">{extra}</Part>
    <Part k="call">{call && <section className="x-call"><img src={sized((call.image2 ?? call.image)!, 1400)} alt="" loading="lazy" /><div><h2>Not Sure? Ask Us</h2><p>{kind.ask.list[1]}, or ask a question, and we will help you choose.</p><WaLink className="x-btn" text="can you help me choose?">Message us on WhatsApp</WaLink></div></section>}</Part>
  </Styled>;
}
