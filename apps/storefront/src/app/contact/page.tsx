import Link from "next/link";
import { Contact } from "@/components/contact";
import { ContactForm, Hours } from "@/components/contact-form";
import { Icon } from "@/components/ui";
import { getDetails } from "@/lib/menus";

export const metadata = { title: "Contact us", description: "Message, call or email Etzin, or find our office address and opening hours." };
const FAQ: [string, React.ReactNode][] = [
  ["When will my order arrive?", <>Usually within 1 to 5 business days. <Link className="lk" href="/track">Track your order</Link></>],
  ["How do I return an item?", <>Contact us within 7 days of delivery with your order number and the reason. <Link className="lk" href="/help/returns">See the steps</Link></>],
  ["How do I know if a product fits my device?", <>Compare the port names on both devices with the product specifications, or read our <Link className="lk" href="/guides">buying guides</Link>. You can also send us a photo of your ports on WhatsApp.</>],
  ["Can I place a bulk order?", <>Yes. <Link className="lk" href="/business">Request a quote</Link> with the products and quantities you need.</>],
];
export default async function Page() {
  const { address: [first, ...more], landmark, map } = await getDetails();
  return <>
    <section className="ct1"><div className="w"><h1>Contact us</h1><p>WhatsApp is the quickest way to reach us. We usually reply within 24 hours.</p><Contact /></div></section>
    <div className="w ct2"><div><h2>Send a message</h2><ContactForm /></div>
      <aside><Hours /><div className="bx1"><h2>Office</h2><p>{[first, landmark, ...more].filter(Boolean).map((x, i) => <span key={i} style={{ display: "block" }}>{x}</span>)}</p>{map && <a className="btn o full" style={{ marginTop: 16 }} href={map} target="_blank" rel="noopener">Open in Maps</a>}</div></aside></div>
    <section className="tint"><div className="w qg" style={{ margin: "0 auto" }}><div><h2>Quick answers</h2><p className="mut" style={{ margin: "8px 0 14px" }}>You may not need to wait for a reply.</p><Link className="lk" href="/help">All help topics</Link></div><div>{FAQ.map(([q, a]) => <details className="faq" key={q}><summary>{q}<Icon n="down" /></summary><p>{a}</p></details>)}</div></div></section>
  </>;
}
