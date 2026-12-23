import type { KindName } from "@/lib/kind";
import { getDetails } from "@/lib/menus";
import Link from "next/link";
import { Card } from "@/components/card";
import { Quote } from "@/components/quote";
import { Icon, Photo } from "@/components/ui";
import { byRank, getCatalogue, sellable, toCard } from "@/lib/catalogue";
import { qs } from "@/lib/format";
import { WaLink } from "@/components/details";

type Space = [string, string, string, string, RegExp];
type Business = { title: string; text: string; ticks: string[]; button: string; message: string; spacesTitle: string; quote: string; spaces: Space[] };
const BUSINESS: Record<KindName, Business> = {
  electronics: { title: "Business and bulk orders", text: "Cables, adapters and pro AV equipment for offices, schools, installers and resellers.", ticks: ["GST invoices for input tax credit", "Help choosing KVM, matrix and wireless HDMI equipment", "Custom-made products for large orders"], button: "Build your quote", message: "I have a business enquiry.", spacesTitle: "Equipment for your space", quote: "Build your quote", spaces: [
  ["Conference rooms", "Wireless HDMI, switches and splitters so anyone can present.", "Conference Room", "hdmi-display", /Wireless/],
  ["Classrooms and halls", "VGA and HDMI converters, long cables and extenders.", "Classroom & Projector", "hdmi-display", /Extenders/],
  ["Control rooms and signage", "KVM, matrix, multiviewer and video wall units.", "", "kvm-pro-av", /Matrix/],
  ["Streaming and studios", "Capture cards and live stream switchers.", "Gaming & Streaming", "kvm-pro-av", /Live Stream/],
] },
  jewellery: { title: "Custom and bulk orders", text: "A piece made to your design, matching sets for a wedding, or gifts for your team.", ticks: ["Send a photo or a sketch of what you want", "Matching pieces in several sizes", "GST invoices for business gifts"], button: "Start your request", message: "I would like to ask about a custom order.", spacesTitle: "What people ask us for", quote: "Your request", spaces: [
    ["Engagement rings", "Your choice of stone, metal and setting.", "Engagement", "rings", /./],
    ["Wedding sets", "Mangalsutras, bangles and bands that match.", "Wedding", "bangles", /./],
    ["Gifts for a team", "The same pendant or studs, as many as you need.", "Gifts", "earrings", /./],
    ["Festive pieces", "Jhumkas and kadas with coloured stones.", "Festive", "necklaces", /./],
  ] },
  fashion: { title: "Bulk and custom orders", text: "Uniforms, team T-shirts with your logo, or matching outfits for a wedding.", ticks: ["Several sizes in one order", "Send a logo, a photo or a sketch", "GST invoices for input tax credit"], button: "Start your request", message: "I would like to ask about a bulk order.", spacesTitle: "What people ask us for", quote: "Your request", spaces: [
    ["Team T-shirts and polos", "Your logo, in the colours you choose.", "Everyday", "men", /polo|tee/i],
    ["Wedding parties", "Matching kurtas, sarees and jackets.", "Wedding", "women", /./],
    ["Office wear", "Shirts and chinos in several sizes.", "Office", "men", /shirt|chino/i],
    ["Gifts", "Dupattas and totes, as many as you need.", "Gifts", "accessories", /./],
  ] },
};
export const generateMetadata = async () => { const b = BUSINESS[(await getDetails()).type]; return { title: b.title, description: b.text }; };
const STEPS = [["Send your list", "Add products and quantities, or describe what you want to build."], ["We check and reply", "We confirm that everything fits together and send a price and delivery date."], ["Order and receive", "Once you approve, we test, pack and deliver with a GST invoice."]];
const FAQ: [string, React.ReactNode][] = [["Is there a minimum order?", "Send us your list, whatever the size. If it is small, you can also order online at the listed price."], ["Can I get a GST invoice?", "Yes. Add your GSTIN here or at checkout."], ["Can I return a bulk order?", <>Standard products follow our <Link className="lk" href="/help/returns">7-day returns policy</Link>. Custom-made products and orders built to your specification cannot be returned.</>], ["Can you make a custom product?", "We can for large orders. Describe what you need in the form and we will tell you if it is possible."]];

export default async function Page() {
  const b = BUSINESS[(await getDetails()).type], { products } = await getCatalogue(), top = products.filter(sellable).sort(byRank);
  const spaces = b.spaces.map(([title, text, setup, cat, type]) => ({ title, text, href: setup ? `/products${qs({ setup })}` : "/categories/kvm-pro-av", p: top.find((p) => p.category === cat && type.test(p.type)) ?? top.find((p) => p.tags.includes(setup)) }));
  return <>
    <section className="bz1"><div className="w"><div><h1>{b.title}</h1><p>{b.text}</p><ul className="tick">{b.ticks.map((x) => <li key={x}>{x}</li>)}</ul><div className="row"><a className="btn g" href="#qs">{b.button}</a><WaLink className="btn gh" text={b.message}><Icon n="chat" />WhatsApp us</WaLink></div></div><div className="ab2">{spaces.map(({ p }) => p && <Link key={p.id} href={`/products/${p.handle}`}><Photo src={p.image} alt={p.name} eager /></Link>)}</div></div></section>
    <section><div className="w"><h2 className="rt" style={{ marginTop: 0 }}>{b.spacesTitle}</h2><div className="bz2">{spaces.map((s) => <Link key={s.title} href={s.href}><div>{s.p && <Photo src={s.p.image} />}</div><h3>{s.title}</h3><p>{s.text}</p><span className="lk">See products</span></Link>)}</div></div></section>
    <section className="tint" id="qs"><div className="w"><h2 className="rt" style={{ marginTop: 0 }}>{b.quote}</h2><Quote start={spaces.flatMap(({ p }) => (p ? [{ handle: p.handle, name: p.name }] : []))} /></div></section>
    <section><div className="w"><h2 className="rt" style={{ marginTop: 0 }}>How it works</h2><ol className="ab5 b3">{STEPS.map(([a, b], i) => <li key={a}><i>{i + 1}</i><h3>{a}</h3><p>{b}</p></li>)}</ol></div></section>
    <section className="tint"><div className="w"><div className="hd"><h2>Popular with businesses</h2><Link className="lk" href="/categories/kvm-pro-av">All KVM &amp; Pro AV</Link></div><div className="grid">{top.filter((p) => p.category === "kvm-pro-av").slice(0, 4).map((p) => <Card key={p.id} p={toCard(p)} />)}</div></div></section>
    <div className="w qg"><h2>Questions</h2><div>{FAQ.map(([q, a]) => <details className="faq" key={q}><summary>{q}<Icon n="down" /></summary><p>{a}</p></details>)}</div></div>
  </>;
}
