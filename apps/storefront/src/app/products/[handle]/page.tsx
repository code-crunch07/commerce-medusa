import { productStory } from "@/lib/blog";
import type { Metadata } from "next";
import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { Card } from "@/components/card";
import { Remember } from "@/components/home-parts";
import { ProductView } from "@/components/product-view";
import { Reviews } from "@/components/reviews";
import { StyleProduct } from "@/components/style/product";
import { Crumb, Icon } from "@/components/ui";
import { byStyle } from "@/lib/by-style";
import { byRank, getCatalogue, sellable, toCard } from "@/lib/catalogue";
import { kindOf } from "@/lib/details";
import { getDetails } from "@/lib/menus";
import type { Together } from "@/lib/types";
import { guidesOf, qs } from "@/lib/format";

type Props = { params: Promise<{ handle: string }> };
export const revalidate = 60;
export const generateStaticParams = () => [];
const get = async (p: Props) => { const { handle } = await p.params, { products } = await getCatalogue(); return { products, p: products.find((x) => x.handle === handle) }; };
export async function generateMetadata(props: Props): Promise<Metadata> {
  const { p } = await get(props); if (!p) return { title: "Page not found" };
  const description = (p.highlights[0] || p.description || p.fullName).slice(0, 155);
  return { title: p.name, description, alternates: { canonical: `/products/${p.handle}` }, openGraph: { title: p.name, description, images: p.image ? [p.image] : [] } };
}
/** "ULTRA LOW LATENCY" becomes "Ultra Low Latency"; short codes like 4K, HDMI and USB-C stay as they are. */
const titleCase = (s: string) => s !== s.toUpperCase() ? s : s.toLowerCase().replace(/\b([a-z])([a-z]*)/g, (w, a, b, at) => (at > 0 && /^(and|or|for|to|of|the|with|in|on|at|by)$/.test(w) ? w : /\d/.test(w) || w.length <= 3 && /^(hdmi|usb|kvm|led|ssd|hdd|dvi|vga|av|pc|tv|ps|hd|uhd|fps|hz|rgb|ir)$/.test(w) ? w.toUpperCase() : a.toUpperCase() + b)).replace(/\b(\d+)(k|p|fps|hz|gb|tb|w|m)\b/gi, (_, n, u) => n + (/^(k|p)$/i.test(u) ? u.toUpperCase() : u.toLowerCase().replace("fps", "FPS").replace("hz", "Hz").replace(/^(gb|tb)$/, (x: string) => x.toUpperCase())));
const split = (t: string) => { const i = t.indexOf(": "); return i > 0 && i < 70 ? { head: titleCase(t.slice(0, i).trim()), body: t.slice(i + 2) } : { head: "", body: t }; };
const Feature = ({ t }: { t: string }) => { const { head, body } = split(t); return <li>{head && <h3>{head}</h3>}<p>{body}</p></li>; };
const words = (s: string) => new Set(s.toLowerCase().match(/[a-z0-9.]+/g) ?? []);
/** True for a line that only repeats the product's long marketplace title. */
const repeatsTitle = (t: string, full: string) => { if (t.includes(": ")) return false; const first = (x: string) => x.toLowerCase().split(/\s+/).slice(0, 4).join(" "); return first(t) === first(full) || [...words(t)].filter((w) => words(full).has(w)).length / Math.max(1, words(t).size) > 0.6; };
const cap = (s: string) => s && s[0].toUpperCase() + s.slice(1);

export default async function Page(props: Props) {
  const { products, p } = await get(props);
  // Emails and orders of a ring from the ring builder link to this product.
  if (!p && (await props.params).handle === "custom-ring") redirect("/build");
  if (!p) notFound();
  const shop = await getDetails(), kind = kindOf(shop), FACTS = kind.facts, soft = shop.type !== "electronics";
  const story = await productStory(p.pid);
  const typeHref = p.category ? `/categories/${p.category}${p.type && p.typeHandle && qs({ sub: p.type })}` : "/products", others = products.filter((x) => x !== p && sellable(x));
  const similar = [...others.filter((x) => x.category === p.category && x.type === p.type), ...others.filter((x) => x.category === p.category && x.type !== p.type).sort(byRank)].slice(0, 4);
  const together: Together[] = p.goesWith.flatMap((id) => products.find((x) => x.pid === id && x !== p && !x.soldOut) ?? []).slice(0, 3).map((x) => {
    const on = x.variants.filter((v) => !v.soldOut), start = Math.max(0, on.findIndex((v) => v.id === x.variantId));
    return { id: x.id, handle: x.handle, name: x.name, image: x.image, start, options: on.map((v) => ({ id: v.id, label: Object.values(v.attrs).filter(Boolean).join(", "), price: v.price })) };
  });
  const seen = new Set<string>(), setup = others.filter((x) => x.category !== p.category && !p.goesWith.includes(x.pid) && x.tags.some((t) => p.tags.includes(t))).sort(byRank).filter((x) => !seen.has(x.category) && seen.add(x.category)).slice(0, 4);
  const highlights = p.highlights.filter((t) => !repeatsTitle(t, p.fullName)), keys = highlights.map((t) => split(t).head).filter((h) => h && h.length <= 40).slice(0, 4);
  const facts = [...p.specs.filter(([k, v]) => FACTS.includes(k) && v.length < 28).sort((a, b) => FACTS.indexOf(a[0]) - FACTS.indexOf(b[0])).slice(0, soft ? 4 : 3), ...(p.worksWith.length ? [["Works with", p.worksWith.slice(0, 2).join(", ")]] : [])];
  const specs = [...p.specs, ...(p.worksWith.length ? [["Works with", p.worksWith.join(", ")]] : []), ["Brand", p.brand], ...(soft && !p.warranty ? [] : [["Warranty", p.warranty || "Contact us"]])].map(([a, b]) => [a, cap(b)]);
  const guide = kind.categoryGuide[p.category], prices = p.variants.map((v) => v.price), site = process.env.NEXT_PUBLIC_SITE_URL!;
  const faq: [string, React.ReactNode][] = [
    kind.faq.fit,
    kind.faq.back,
    [kind.faq.warranty[0], p.certificate ? `Yes: ${p.certificate}.` : p.warranty && !soft ? `This product has a ${p.warranty}. Contact us with your order number if it develops a fault.` : kind.faq.warranty[1]],
    ["Can I buy in bulk?", <>Yes. <Link className="lk" href={`/business?p=${p.handle}`}>Request a quote</Link> with the quantity you need.</>],
  ];
  const data = { "@context": "https://schema.org", "@type": "Product", name: p.name, image: p.images.slice(0, 5), description: p.highlights[0] || p.fullName, brand: { "@type": "Brand", name: p.brand },
    ...(p.rating ? { aggregateRating: { "@type": "AggregateRating", ratingValue: p.rating.average, reviewCount: p.rating.count } } : {}),
    offers: { "@type": "AggregateOffer", priceCurrency: "INR", lowPrice: Math.min(...prices), highPrice: Math.max(...prices), offerCount: prices.length, availability: `https://schema.org/${p.soldOut ? "OutOfStock" : "InStock"}`, url: `${site}/products/${p.handle}` } };
  // The Jewellery and Fashion designs: what goes with it in other categories, then more like it.
  const mates = [...p.goesWith.flatMap((id) => others.find((x) => x.pid === id) ?? []), ...setup].filter((x, i, l) => x.image && l.indexOf(x) === i), rest = [...similar, ...others.filter((x) => !similar.includes(x)).sort(byRank)].filter((x) => x.image && !mates.includes(x)).slice(0, 4);
  // Clothes are only shown together when the shop says they match. One match alone starts the row of similar pieces.
  const worn = mates.filter((x) => p.goesWith.includes(x.pid)), pair = worn.length > 1;
  const styled = (s: "jewel" | "fashion") => <><StyleProduct key={p.id} s={s} card={toCard(p)} about={p.description} images={p.images} variants={p.variants} start={p.defaultIndex} crumbs={[...(p.category ? [[p.categoryName, `/categories/${p.category}`] as [string, string]] : []), ...(p.typeHandle ? [[p.type, typeHref] as [string, string]] : [])]} facts={[...specs.filter(([, b]) => b), ...(p.certificate ? [["Certificate", p.certificate]] : [])]} points={highlights} chart={p.sizeChart} mates={(s === "jewel" ? mates.slice(0, 2) : pair ? worn.slice(0, 4) : []).map(toCard)} more={(s === "jewel" || pair ? rest : [...worn, ...rest.filter((x) => !worn.includes(x))].slice(0, 4)).map(toCard)} moreHref={p.category ? `/categories/${p.category}` : "/products"} />
    {story && <div className="w x-rest" style={{ paddingTop: 0, paddingBottom: 48 }}><h2>Description</h2><div className="rich" dangerouslySetInnerHTML={{ __html: story }} /></div>}<div className="w x-rest" style={{ paddingTop: 0, paddingBottom: 64 }}><Reviews pid={p.pid} rating={p.rating} /></div></>;
  return <>
    <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(data).replace(/</g, "\\u003c") }} />
    <Remember id={p.id} />
    {await byStyle({ jewel: () => styled("jewel"), fashion: () => styled("fashion"), classic: () => <>
    <Crumb items={[...(p.category ? [[p.categoryName, `/categories/${p.category}`] as [string, string]] : []), ...(p.typeHandle ? [[p.type, typeHref] as [string, string]] : []), [p.name]]} />
    <ProductView key={p.id} card={toCard(p)} images={p.images} variants={p.variants} start={p.defaultIndex} type={p.type} typeHref={typeHref} chips={p.badges[0] === p.type ? [] : p.badges} warranty={p.certificate || p.warranty} amazon={p.amazon} hasBox={p.inBox.length > 0} hasChart={p.sizeChart.length > 1} together={together} keys={keys} />
    <div className="w ds"><div>
      <section id="ov"><h2>Overview</h2>{facts.length > 1 && <dl className="fct">{facts.map(([k, v]) => <div key={k}><dt>{k}</dt><dd>{v}</dd></div>)}</dl>}
        {highlights.length ? <><ul className="fe">{highlights.slice(0, 4).map((t, i) => <Feature key={i} t={t} />)}</ul>{highlights.length > 4 && <details className="mr"><summary className="lk">Show {highlights.length - 4} more</summary><ul className="fe">{highlights.slice(4).map((t, i) => <Feature key={i} t={t} />)}</ul></details>}</> : <p>{p.description || p.fullName}</p>}</section>
      {story && <section id="dsc"><h2>Description</h2>{/* Cleaned by the shop server when it was saved. */}<div className="rich" dangerouslySetInnerHTML={{ __html: story }} /></section>}
      {p.sizeChart.length > 1 && <section id="szc"><h2>Size chart</h2><div className="tw prose"><table><tbody>{p.sizeChart.map((r, i) => <tr key={i}>{r.map((x, j) => i ? <td key={j}>{x}</td> : <th key={j}>{x}</th>)}</tr>)}</tbody></table></div><p className="mut"><Link className="lk" href={`/guides/${kind.sizeGuide}`}>How to measure</Link></p></section>}
      <section id="qa"><h2>Questions</h2>{faq.map(([q, a]) => <details className="faq" key={q}><summary>{q}<Icon n="down" /></summary><p>{a}</p></details>)}</section>
      <Reviews pid={p.pid} rating={p.rating} /></div>
      <aside>{p.inBox.length > 0 && <section id="bxx"><h2>{kind.box}</h2><ul className="bxl">{p.inBox.join(", ").split(/\s*,\s*(?=\d)/).map((x, i) => <li key={i}>{x}</li>)}</ul></section>}
        <section id="spx"><h2>{kind.specs}</h2><table><tbody>{specs.map(([a, b], i) => <tr key={i}><td>{a}</td><td>{b}</td></tr>)}</tbody></table></section>
        {guide && <Link className="gd" href={`/guides/${guide}`}><span>Buying guide</span><b>{guidesOf(shop.type)[guide].title}</b></Link>}</aside></div>
    {setup.length > 2 && <section className="rel"><div className="w"><div className="hd"><div><h2>{kind.bundle}</h2><p className="mut" style={{ marginTop: 4 }}>Popular for {p.tags[0]}</p></div></div><div className="grid">{setup.map((x) => <Card key={x.id} p={toCard(x)} />)}</div></div></section>}
    {similar.length > 0 && <section className="tint rel"><div className="w"><div className="hd"><h2>Compare similar products</h2><Link className="lk" href={p.category ? `/categories/${p.category}` : "/products"}>All {p.categoryName || "products"}</Link></div><div className="grid">{similar.map((x) => <Card key={x.id} p={toCard(x)} />)}</div></div></section>}
    </> })}
  </>;
}
