import Link from "next/link";
import { Fragment, type ReactNode } from "react";
import { Card } from "@/components/card";
import { CopyCode, Finder, Popular, Ranges, RecentlyViewed, Slider } from "@/components/home-parts";
import { HomeSections } from "@/components/home-sections";
import { FashionHome } from "@/components/style/fashion-home";
import { JewelHome } from "@/components/style/jewel-home";
import { Icon, Photo } from "@/components/ui";
import { byStyle } from "@/lib/by-style";
import { byRank, getCatalogue, sellable, toCard, typesIn } from "@/lib/catalogue";
import { fromPrice, guidesOf, qs } from "@/lib/format";
import { guideChecks } from "@/lib/guide-checks";
import { type Banner, getSections, type Section } from "@/lib/homepage";
import { kindOf } from "@/lib/details";
import { getDetails } from "@/lib/menus";
import { connections } from "@/lib/search";
import { getSlides, slideProducts, toSlides } from "@/lib/slides";
import type { Product } from "@/lib/types";

export const revalidate = 60;
const CONNECTIONS = [["USB-C", "HDMI"], ["HDMI", "VGA"], ["DisplayPort", "HDMI"], ["USB-C", "DisplayPort"], ["DVI", "HDMI"]];
const TRUST = ["truck", "back", "bill", "lock"], BG: Record<string, string> = { grey: "tint", cream: "dl9" };
const Head = ({ s, children }: { s: Section; children?: ReactNode }) => <div className="hd"><div><h2>{s.title}</h2>{s.text && <p>{s.text}</p>}</div>{children}</div>;
const Row = ({ l }: { l: Product[] }) => <div className={`grid g5 ${l.length > 5 ? "g10" : "rw"}`}>{l.map((p) => <Card key={p.id} p={toCard(p)} />)}</div>;
const BannerCard = ({ b, photo }: { b: Banner; photo: string | null }) => b.kind === "code"
  ? <div className="pbn cpb"><div><h2>{b.title}</h2>{b.text && <p>{b.text}</p>}<div className="row"><b>{b.code}</b><CopyCode code={b.code!} /></div></div></div>
  : <Link className={`pbn ${b.tone === "cream" ? "y" : ""}`} href={b.link!}><div><h2>{b.title}</h2><p>{b.text}</p><span className="lk">{b.button}</span></div>{photo && <Photo src={photo} />}</Link>;

export default async function Home() {
  const [{ products: P, categories }, rows, sections, shop] = await Promise.all([getCatalogue(), getSlides(), getSections(), getDetails()]), kind = kindOf(shop), GUIDES = guidesOf(shop.type), pairs = kind.resolution ? connections(P) : {}, checks = kind.resolution ? guideChecks(P) : {};
  const ranked = P.filter(sellable).sort(byRank), top = (l: Product[]) => l.filter(sellable).slice(0, 10);
  const best = top(P.filter((p) => p.rank).sort(byRank));
  const tabs = ([["Best sellers", best], ["Trending", top(P.filter((p) => p.trending))], ["New", top(P.filter((p) => p.isNew))]] as [string, Product[]][]).filter((t) => t[1].length);
  const byPid = new Map(P.map((p) => [p.pid, p])), chosen = (s: Section) => (s.settings.product_ids ?? []).flatMap((id) => byPid.get(id) ?? []).filter(sellable);
  /* each product appears in one automatic row only */
  const used = new Set([...slideProducts(rows, P), ...best, ...sections.flatMap(chosen)].map((p) => p.id));
  const five = (l: Product[]) => { const o: Product[] = []; for (const p of l) if (o.length < 5 && sellable(p) && !used.has(p.id)) { used.add(p.id); o.push(p); } return o; };
  const inCat = (c: string) => P.filter((p) => p.category === c), saving = (p: Product) => p.mrp - p.lo;
  const big = P.filter((p) => p.best >= kind.deal).length, deals = five(P.filter((p) => p.off >= kind.deal).sort((a, b) => saving(b) - saving(a))), pro = five(P.filter((p) => p.lo >= 10000 && p.category === "kvm-pro-av"));
  const slides = toSlides(rows, P, deals, big);
  // A small shop runs out of products it has not shown yet: then a row repeats some instead of staying short.
  const fill = (row: Product[], more: Product[]) => [...row, ...more.filter((p) => !row.includes(p))].slice(0, 5);
  const setups = kind.setups.map(([name, text]) => { const l = P.filter((p) => p.tags.includes(name)), p = l.filter((x) => sellable(x) && !used.has(x.id)).sort(byRank)[0] ?? l[0]; if (p) used.add(p.id); return { name, text, p, n: l.length }; }).filter((s) => s.p);
  const ranges = categories.slice(0, 5).map((c) => ({ handle: c.handle, short: c.short, count: inCat(c.handle).length, types: typesIn(inCat(c.handle)).slice(0, 7).map((t) => t[0]), products: fill(five(inCat(c.handle).sort(byRank)), ranked.filter((p) => p.category === c.handle)).map(toCard) }));
  const cheap = P.filter((p) => p.lo <= kind.small.max && !p.soldOut), cats = new Set<string>(), one = ranked.filter((p) => p.lo <= kind.small.max && !used.has(p.id)).filter((p) => !cats.has(p.category) && cats.add(p.category)).slice(0, 4);
  // One of each category first. A shop with few categories shows more of the same.
  const small = [...one, ...ranked.filter((p) => cheap.includes(p) && !one.includes(p)).sort((a, b) => +used.has(a.id) - +used.has(b.id))].slice(0, 4);
  const counts = Object.fromEntries(Object.entries(pairs).map(([a, m]) => [a, Object.fromEntries(Object.entries(m).map(([b, l]) => [b, l.length]))]));

  const auto = (s: Section) => {
    const { source, category } = s.settings;
    if (source === "best") return best.slice(0, 5);
    if (source === "new") return five(P.filter((p) => p.isNew).sort((a, b) => b.listed.localeCompare(a.listed)));
    if (source === "savings") return five(P.filter((p) => p.off > 0).sort((a, b) => saving(b) - saving(a)));
    return source === "category" ? five(inCat(category!).sort(byRank)) : [];
  };
  const draw = (s: Section): ReactNode => {
    const picked = chosen(s), x = s.settings;
    switch (s.type) {
      case "trust": return <section className="tr"><div className="w">{x.items!.map((t, i) => <div key={i}><Icon n={TRUST[i]} /><span><b>{t.title}</b>{t.text}</span></div>)}</div></section>;
      case "categories": return <section className="s9"><div className="w"><Head s={s}><Link className="lk" href="/products">All {P.length} products</Link></Head><div className="c10">{categories.map((c) => { const l = inCat(c.handle); return <Link key={c.handle} href={`/categories/${c.handle}`}><div><Photo src={l.filter((p) => p.image).sort(byRank)[0]?.image ?? null} /></div><b>{c.short}</b><span>{l.length} products</span></Link>; })}</div></div></section>;
      case "popular": return tabs.length > 0 && <section className="tint s9"><div className="w"><Popular title={s.title} tabs={tabs.map(([t, l]) => [t, l.map(toCard)])} /></div></section>;
      case "banners": return <section className="pb" style={{ paddingTop: 48 }}><div className={`w pb${x.banners!.length}`}>{x.banners!.map((b, i) => <BannerCard key={i} b={b} photo={b.image_url ?? (b.product_id ? byPid.get(b.product_id)?.image ?? null : null)} />)}</div></section>;
      case "finder": return Object.keys(pairs).length > 0 && <section className="f9"><div className="w"><Finder title={s.title} text={s.text} pairs={counts} /><div className="pc"><span>Popular connections</span>{CONNECTIONS.filter(([a, b]) => pairs[a]?.[b]).map(([a, b]) => <Link key={a + b} href={`/products${qs({ from: a, to: b })}`}>{a} to {b}</Link>)}</div></div></section>;
      case "savings": { const l = picked.length ? picked : deals; return l.length > 0 && <section className="dl9 s9"><div className="w"><Head s={s}><div className="tabs">{kind.prices.map(([t, v]) => <Link key={v} className="chip" href={`/deals${qs({ price: v })}`}>{t}</Link>)}<Link className="btn p" href="/deals">All deals</Link></div></Head><Row l={l} /></div></section>; }
      case "ranges": return <section className="s9"><div className="w"><Ranges title={s.title} ranges={ranges} /></div></section>;
      case "small": return small.length > 3 && <section className="pb"><div className="w"><div className="pbw"><div><h2>{s.title}</h2><p>{cheap.length} products in stock with prices starting at ₹{kind.small.max.toLocaleString("en-IN")} or less.</p><Link className="btn p" href={`/products${qs({ price: `0-${kind.small.max}` })}`}>Shop under {kind.small.name}</Link></div><div className="pbi">{small.map((p) => <Link key={p.id} href={`/products/${p.handle}`}><Photo src={p.image} alt={p.name} />{fromPrice(p)}</Link>)}</div></div></div></section>;
      case "setups": return <section className="tint s9"><div className="w"><Head s={s} /><div className="sg2">{setups.map((x) => <Link key={x.name} href={`/products${qs({ setup: x.name })}`}><div><h3>{x.name}</h3><p>{x.text}</p><span>{x.n} products</span></div><Photo src={x.p.image} /></Link>)}</div></div></section>;
      case "pro": { const l = picked.length ? picked : pro; return <section className="pro s9"><div className="w"><Head s={s}><div className="row"><Link className="btn g" href="/business">Request a quote</Link><Link className="btn gh" href="/categories/kvm-pro-av">View range</Link></div></Head><Row l={l} /></div></section>; }
      case "products": { const l = x.source === "picked" ? picked : auto(s); return l.length > 0 && <section className={`s9 ${BG[x.background!] ?? ""}`}><div className="w"><Head s={s}>{x.button && x.link && <Link className="btn p" href={x.link}>{x.button}</Link>}</Head><Row l={l} /></div></section>; }
      case "recent": return <RecentlyViewed title={s.title} />;
      case "guides": return <section className="s9"><div className="w"><Head s={s}><Link className="lk" href="/guides">All guides</Link></Head><div className="gd9">{Object.entries(GUIDES).map(([k, g]) => <Link key={k} href={`/guides/${k}`}><div><Photo src={(checks[k] ? checks[k].image?.image : inCat(g.category).filter(sellable).sort(byRank)[0]?.image) ?? null} /></div><h3 className={/(^|\s)[a-z][A-Z]/.test(g.title) ? "asis" : undefined}>{g.title}</h3><p>{g.intro}</p><span className="lk">{checks[k] ? "Answer 2 questions" : "Read the guide"}</span></Link>)}</div></div></section>;
      default: return null;
    }
  };

  // The Jewellery and Fashion designs have a homepage of their own. Sections added in the admin are shown on it too.
  const extra = sections.filter((s) => s.type === "banners" || s.type === "products").map((s) => <Fragment key={s.key}>{draw(s)}</Fragment>), own = { products: P, categories, slides, kind };
  return byStyle({ jewel: () => <JewelHome {...own} ring={shop.ring} extra={extra} />, fashion: () => <FashionHome {...own} extra={extra} />, classic: () => <>
    {slides.length ? <Slider key={slides.map((s) => s.id).join()} slides={slides} /> : <h1 className="vh">{kind.title}</h1>}
    <HomeSections items={sections.map((s) => ({ key: s.key, node: draw(s) }))} />
  </> });
}
