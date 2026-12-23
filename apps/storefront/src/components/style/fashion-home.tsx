import Link from "next/link";
import { byRank, sellable, toCard, typesIn } from "@/lib/catalogue";
import { plural, qs, rs, sized } from "@/lib/format";
import type { Kind } from "@/lib/kind";
import type { Category, Product } from "@/lib/types";
import type { Slide } from "../home-parts";
import { Photo } from "../ui";
import { Piece } from "./card";
import { Dyes, Looks, Panels, type Look, type Panel } from "./fashion-parts";
import { Part, Styled } from "./shared";

/* eslint-disable @next/next/no-img-element */
/** Colour families: the words that belong to each, its background and the colour of text on it. */
const DYES: [string, RegExp, string, string][] = [["Pink", /pink|rani|magenta|rose|lavender|plum|purple/i, "#dd3f86", "#fff"], ["Red", /red|maroon|wine|burgundy|sindoor/i, "#cf2323", "#fff"], ["Orange", /orange|rust|coral|peach|brick/i, "#ec6a1c", "#24100a"], ["Yellow", /yellow|mustard|haldi/i, "#f2c417", "#241d00"], ["Green", /green|olive|sage|mint|teal/i, "#17553c", "#fff"], ["Blue", /blue|navy|indigo|denim/i, "#4f7fae", "#fff"], ["Black", /black|charcoal|grey|gray/i, "#26262a", "#fff"], ["Cream", /cream|ivory|white|beige|sand|khaki|natural/i, "#e9dfcb", "#24201a"]];
const CLOTH: Record<string, string> = { Cotton: "Breathes well and gets softer with every wash.", Linen: "Cool on the skin and meant to crease. Leave it be.", Silk: "Light, with a natural shine. Keep it folded in cotton.", Wool: "Warm without the weight. Air it between wears.", Denim: "Stiff at first, then shaped to you.", Georgette: "Light and floaty, and it hardly creases.", Rayon: "Soft with an easy fall.", Viscose: "Soft with an easy fall." };
const PANEL = ["#dd4f9a", "#cc1b1b", "#b88a06", "#e8650c", "#0d4a33"];
/** The homepage of the Fashion design. Each part is made from the shop's own products, and is left out when there are too few for it. */
export function FashionHome({ products: P, categories, slides, kind, extra }: { products: Product[]; categories: Category[]; slides: Slide[]; kind: Kind; extra: React.ReactNode }) {
  const ranked = P.filter((p) => sellable(p) && p.image).sort(byRank), dye = (p: Product) => DYES.find(([, r]) => p.facts.colour.some((c) => r.test(c)) || (!p.facts.colour.length && r.test(p.name)));
  const mine: Panel[] = slides.filter((s) => s.images[0]?.src).slice(0, 5).map((s, i) => ({ id: s.id, title: s.title, text: s.text, href: s.href, link: s.link, image: s.images[0].src!, colour: PANEL[i] }));
  const spare = ranked.filter((p) => !mine.some((m) => m.href.endsWith(`/${p.handle}`))), panels = [...mine, ...spare.slice(0, 5 - mine.length).map((p, i) => ({ id: p.id, title: p.name, text: rs(p.lo), href: `/products/${p.handle}`, link: "Shop this look", image: p.image!, colour: dye(p)?.[2] ?? PANEL[mine.length + i] }))];
  const types = typesIn(ranked).slice(0, 6).map(([t, n]) => ({ t, n, p: ranked.find((p) => p.type === t)! })), fresh = [...ranked.filter((p) => p.isNew), ...ranked.filter((p) => !p.isNew).sort((a, b) => b.listed.localeCompare(a.listed))].slice(0, 5);
  const byPid = new Map(ranked.map((p) => [p.pid, p])), names = new Set<string>(), looks: Look[] = ranked.map((p) => ({ p, list: [p, ...p.goesWith.flatMap((id) => byPid.get(id) ?? [])].slice(0, 4), name: p.tags.find((t) => kind.setups.some(([x]) => x === t) && !names.has(t)) })).filter((x) => x.list.length > 1 && x.name && !names.has(x.name) && names.add(x.name)).slice(0, 3).map((x) => ({ name: x.name!, image: (x.p.image2 ?? x.p.image)!, list: x.list.map(toCard) }));
  const dyes = DYES.map((d) => ({ name: d[0], back: d[2], ink: d[3], list: ranked.filter((p) => dye(p) === d).slice(0, 4).map(toCard) })).filter((d) => d.list.length > 1);
  const two = categories.map((c) => ({ c, p: ranked.filter((p) => p.category === c.handle)[1] ?? ranked.find((p) => p.category === c.handle) })).filter((x) => x.p).slice(0, 2);
  const cloth = Object.entries(ranked.reduce<Record<string, Product[]>>((m, p) => { for (const f of p.facts.fabric) (m[f] ??= []).push(p); return m; }, {})).sort((a, b) => b[1].length - a[1].length).slice(0, 3), street = ranked.slice(0, 12).map((p) => ({ p, src: p.image2 ?? p.image! }));
  return <Styled s="fashion">
    {panels.length > 1 ? <Panels list={panels} /> : <h1 className="vh">{kind.title}</h1>}
    <Part k="types">{types.length > 3 && <section className="x-wrap"><div className="x-hd"><h2>Start With A Shape</h2><Link className="x-lk" href="/products">Shop everything</Link></div><nav className="x-cats" aria-label="Kinds of clothes" style={{ gridTemplateColumns: `repeat(${types.length},1fr)` }}>{types.map(({ t, n, p }) => <Link key={t} href={`/categories/${p.category}${qs({ sub: t })}`}><div className="x-im"><Photo src={sized(p.image!, 520)} /></div><span>{t}<small>{n}</small></span></Link>)}</nav></section>}</Part>
    <Part k="fresh">{fresh.length > 4 && <section className="x-wrap"><div className="x-hd"><h2>Just Landed</h2><Link className="x-lk" href="/new">See all new pieces</Link></div><div className="x-mix">{fresh.map((p, i) => <Piece key={p.id} s="fashion" p={toCard(p)} big={!i} />)}</div></section>}</Part>
    <Part k="looks">{looks.length > 0 && <Looks looks={looks} />}</Part>
    <Part k="dyes">{dyes.length > 2 && <section className="x-wrap"><div className="x-hd"><div><h2>Shop By Colour</h2><p>Know the colour but not the outfit? Start here.</p></div></div><Dyes list={dyes} /></section>}</Part>
    <Part k="who">{two.length > 1 && <section className="x-who">{two.map(({ c, p }) => <Link key={c.handle} href={`/categories/${c.handle}`}><img src={sized((p!.image2 ?? p!.image)!, 1200)} alt="" loading="lazy" /><div><h2>{c.name}</h2><p>{c.description}</p></div></Link>)}</section>}</Part>
    <Part k="cloth">{cloth.length > 2 && <section className="x-wrap"><div className="x-hd"><h2>What It Is Made Of</h2></div><div className="x-cloth">{cloth.map(([f, l]) => <Link key={f} href={`/products${qs({ fabric: f })}`}><div className="x-im"><img src={sized(l[0].image!, 900)} alt="" loading="lazy" /></div><h3>{f}</h3><p>{Object.entries(CLOTH).find(([k]) => f.includes(k))?.[1]} {plural(l.length, "piece")}.</p></Link>)}</div></section>}</Part>
    <Part k="extra">{extra}</Part>
    <Part k="street">{street.length > 5 && <section className="x-st" style={{ marginBottom: 0 }}><div className="x-wrap x-hd"><h2>Out On The Street</h2></div><div className="x-rail">{street.map(({ p, src }) => <Link key={p.id} href={`/products/${p.handle}`}><img src={sized(src, 640)} alt={p.name} loading="lazy" /></Link>)}</div></section>}</Part>
  </Styled>;
}
