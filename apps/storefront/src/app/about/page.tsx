import type { KindName } from "@/lib/kind";
import { getDetails } from "@/lib/menus";
import Link from "next/link";
import { Photo } from "@/components/ui";
import { byRank, getCatalogue, sellable } from "@/lib/catalogue";

type About = { h1: string; text: string; what: string; how: [string, string, string]; steps: string[][]; values: string[][]; end: [string, string, string] };
const ABOUT: Record<KindName, About> = {
  electronics: {
    h1: "We make the parts that connect everything else", text: "{name} is a Mumbai company. We make and sell HDMI, USB-C, audio, storage and pro AV accessories for homes, offices and studios across India.", what: "What we make",
    how: ["We control how our products are made", "Adapters look alike until one drops the picture in the middle of a meeting. We work directly with manufacturing, so we can set the specifications and change a product when customers tell us what is missing.", "It also keeps our prices competitive, because there are fewer steps between the factory and you."],
    steps: [["Made to our specification", "We refine products using customer suggestions and performance benchmarks."], ["Checked and packed", "We check every shipment and pack it compactly in protective material."], ["Sent with less waste", "We use degradable materials and packaging whenever possible."], ["Supported after delivery", "Return within 7 days, or message us if something stops working."]],
    values: [["Excellence", "We give our staff the training and resources to do their best work."], ["Shared success", "We do well when our customers, partners and community do well."], ["Integrity", "We are open about what we sell, what it does and what it costs."], ["Innovation", "We follow new standards closely and update our range as they change."]],
    end: ["Buying for an office or AV project?", "Tell us what you need and how many. We will reply with a price and delivery date.", "Request a quote"],
  },
  jewellery: {
    h1: "Jewellery to wear, not to keep in a locker", text: "{name} sells rings, earrings, necklaces, bangles and bracelets in gold, diamond and pearl, for every day and for the big days.", what: "Our collections",
    how: ["Clear details, before you buy", "Jewellery is hard to judge from a photo. So each product page lists the metal, its purity, the weight and the stones, with the sizes you can order.", "If something is missing or you want to see more, ask us. We would rather answer ten questions than have you guess."],
    steps: [["Choose the piece", "Filter by metal, purity, stone or occasion."], ["Find your size", "Use our ring size guide, or ask us on WhatsApp."], ["We check and pack", "Each piece is checked, boxed and sent in a sealed parcel."], ["Return within 7 days", "Contact us within 7 days of delivery if it is not right."]],
    values: [["Clarity", "We say what a piece is made of and what it costs."], ["Care", "We help you choose a size and look after what you buy."], ["Comfort", "We look for pieces that are easy to wear all day."], ["Service", "You can reach a person before and after you order."]],
    end: ["Have a design in mind?", "Send us a photo or describe it, with your budget and date. We will tell you if we can make it.", "Ask about a custom piece"],
  },
  fashion: {
    h1: "Clothes you reach for again", text: "{name} sells kurtas, sarees, dresses, shirts, jeans and kids' clothes, for every day and for the days you dress up.", what: "Our collections",
    how: ["Know what you are buying", "Clothes are hard to judge on a screen. So each product page lists the fabric, the fit and how to wash it, with the sizes and colours you can order.", "If you are unsure about a size, ask us. We would rather measure a shirt for you than have you guess."],
    steps: [["Choose a style", "Filter by size, colour, fabric or occasion."], ["Find your size", "Use the size chart, or ask us on WhatsApp."], ["We check and pack", "Each item is checked, folded and sent in a sealed parcel."], ["Return within 7 days", "Contact us within 7 days of delivery if it does not fit."]],
    values: [["Clarity", "We say what a garment is made of and how it fits."], ["Comfort", "We look for clothes that are easy to wear all day."], ["Care", "We help you choose a size and look after what you buy."], ["Service", "You can reach a person before and after you order."]],
    end: ["Dressing a team or a wedding party?", "Tell us the styles, sizes and date. We will reply with a price and what we can do.", "Ask for a quote"],
  },
};
export const generateMetadata = async () => { const d = await getDetails(); return { title: "About us", description: ABOUT[d.type].text.replace("{name}", d.name) }; };

export default async function Page() {
  const shop = await getDetails(), a = ABOUT[shop.type], { products, categories, byId } = await getCatalogue(), top = products.filter(sellable).sort(byRank);
  const own = ["b684c649", "b684b6cf", "b684c48a", "b684b864"].flatMap((id) => { const p = byId.get(id); return p?.image ? [p] : []; }), four = [...own, ...top.filter((p) => !own.includes(p))].slice(0, 4);
  const range = categories.map((c) => { const l = products.filter((p) => p.category === c.handle); return { c, n: l.length, image: l.filter((p) => p.image).sort(byRank)[0]?.image ?? null }; }).slice(0, 5);
  return <>
    <section className="ab1"><div className="w"><div><h1>{a.h1}</h1><p>{a.text.replace("{name}", shop.name)}</p><div className="row"><Link className="btn g" href="/products">Shop products</Link><Link className="btn gh" href="/contact">Contact us</Link></div></div><div className="ab2">{four.map((p) => <Link key={p.id} href={`/products/${p.handle}`}><Photo src={p.image} alt={p.name} eager /></Link>)}</div></div></section>
    <div className="w"><dl className="ab3">{[[products.length, "products"], [categories.length, "categories"], ["7 days", "to return a product"], ["1 to 5 days", "usual delivery time"]].map(([b, t]) => <div key={t}><dd>{b}</dd><dt>{t}</dt></div>)}</dl></div>
    <section><div className="w ab4"><h2>{a.how[0]}</h2><div className="prose"><p>{a.how[1]}</p><p>{a.how[2]}</p></div></div></section>
    <section className="tint"><div className="w"><h2 className="rt" style={{ marginTop: 0 }}>From us to you</h2><ol className="ab5">{a.steps.map(([a, b], i) => <li key={a}><i>{i + 1}</i><h3>{a}</h3><p>{b}</p></li>)}</ol></div></section>
    <section><div className="w"><h2 className="rt" style={{ marginTop: 0 }}>What we stand for</h2><div className="ab6">{a.values.map(([a, b]) => <div key={a}><h3>{a}</h3><p>{b}</p></div>)}</div></div></section>
    <section className="tint"><div className="w"><div className="hd"><h2>{a.what}</h2><Link className="lk" href="/products">All products</Link></div><div className="cats">{range.map(({ c, n, image }) => <Link key={c.handle} href={`/categories/${c.handle}`}><div style={{ background: "#fff", position: "relative" }}><Photo src={image} /></div>{c.name}<span>{n} products</span></Link>)}</div></div></section>
    <section className="pro"><div className="w hd" style={{ marginBottom: 0 }}><div><h2>{a.end[0]}</h2><p>{a.end[1]}</p></div><Link className="btn g" href="/business">{a.end[2]}</Link></div></section>
  </>;
}
