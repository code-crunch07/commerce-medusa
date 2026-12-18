import Link from "next/link";
import { Photo } from "@/components/ui";
import { byRank, getCatalogue, sellable } from "@/lib/catalogue";

export const metadata = { title: "About us", description: "Etzin is a Mumbai company. We make and sell HDMI, USB-C, audio, storage and pro AV accessories." };
const STEPS = [["Made to our specification", "We refine products using customer suggestions and performance benchmarks."], ["Checked and packed", "We check every shipment and pack it compactly in protective material."], ["Sent with less waste", "We use degradable materials and packaging whenever possible."], ["Supported after delivery", "Return within 7 days, or message us if something stops working."]];
const VALUES = [["Excellence", "We give our staff the training and resources to do their best work."], ["Shared success", "We do well when our customers, partners and community do well."], ["Integrity", "We are open about what we sell, what it does and what it costs."], ["Innovation", "We follow new standards closely and update our range as they change."]];

export default async function Page() {
  const { products, categories, byId } = await getCatalogue(), top = products.filter(sellable).sort(byRank);
  const own = ["b684c649", "b684b6cf", "b684c48a", "b684b864"].flatMap((id) => { const p = byId.get(id); return p?.image ? [p] : []; }), four = [...own, ...top.filter((p) => !own.includes(p))].slice(0, 4);
  const range = categories.map((c) => { const l = products.filter((p) => p.category === c.handle); return { c, n: l.length, image: l.filter((p) => p.image).sort(byRank)[0]?.image ?? null }; }).slice(0, 5);
  return <>
    <section className="ab1"><div className="w"><div><h1>We make the parts that connect everything else</h1><p>Etzin is a Mumbai company. We make and sell HDMI, USB-C, audio, storage and pro AV accessories for homes, offices and studios across India.</p><div className="row"><Link className="btn g" href="/products">Shop products</Link><Link className="btn gh" href="/contact">Contact us</Link></div></div><div className="ab2">{four.map((p) => <Link key={p.id} href={`/products/${p.handle}`}><Photo src={p.image} alt={p.name} eager /></Link>)}</div></div></section>
    <div className="w"><dl className="ab3">{[[products.length, "products"], [categories.length, "categories"], ["7 days", "to return a product"], ["1 to 5 days", "usual delivery time"]].map(([b, t]) => <div key={t}><dd>{b}</dd><dt>{t}</dt></div>)}</dl></div>
    <section><div className="w ab4"><h2>We control how our products are made</h2><div className="prose"><p>Adapters look alike until one drops the picture in the middle of a meeting. We work directly with manufacturing, so we can set the specifications and change a product when customers tell us what is missing.</p><p>It also keeps our prices competitive, because there are fewer steps between the factory and you.</p></div></div></section>
    <section className="tint"><div className="w"><h2 className="rt" style={{ marginTop: 0 }}>From us to you</h2><ol className="ab5">{STEPS.map(([a, b], i) => <li key={a}><i>{i + 1}</i><h3>{a}</h3><p>{b}</p></li>)}</ol></div></section>
    <section><div className="w"><h2 className="rt" style={{ marginTop: 0 }}>What we stand for</h2><div className="ab6">{VALUES.map(([a, b]) => <div key={a}><h3>{a}</h3><p>{b}</p></div>)}</div></div></section>
    <section className="tint"><div className="w"><div className="hd"><h2>What we make</h2><Link className="lk" href="/products">All products</Link></div><div className="cats">{range.map(({ c, n, image }) => <Link key={c.handle} href={`/categories/${c.handle}`}><div style={{ background: "#fff", position: "relative" }}><Photo src={image} /></div>{c.name}<span>{n} products</span></Link>)}</div></div></section>
    <section className="pro"><div className="w hd" style={{ marginBottom: 0 }}><div><h2>Buying for an office or AV project?</h2><p>Tell us what you need and how many. We will reply with a price and delivery date.</p></div><Link className="btn g" href="/business">Request a quote</Link></div></section>
  </>;
}
