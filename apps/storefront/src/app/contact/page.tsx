import Link from "next/link";
import { Contact } from "@/components/contact";
import { ContactForm, Hours } from "@/components/contact-form";
import { Icon } from "@/components/ui";
import { kindOf } from "@/lib/details";
import { getDetails } from "@/lib/menus";

export const generateMetadata = async () => ({ title: "Contact us", description: `Message, call or email ${(await getDetails()).name}, or find our office address and opening hours.` });
const FAQ: [string, React.ReactNode][] = [
  ["When will my order arrive?", <>Usually within 1 to 5 business days. <Link className="lk" href="/track">Track your order</Link></>],
  ["How do I return an item?", <>Contact us within 7 days of delivery with your order number and the reason. <Link className="lk" href="/help/returns">See the steps</Link></>],
  ["Can I place a bulk order?", <>Yes. <Link className="lk" href="/business">Request a quote</Link> with the products and quantities you need.</>],
];
export default async function Page() {
  const details = await getDetails(), { address: [first, ...more], landmark, map } = details, [q0, a0] = kindOf(details).contactFaq;
  const faq: typeof FAQ = [...FAQ.slice(0, 2), [q0, <>{a0} <Link className="lk" href="/guides">Read our guides</Link></>], ...FAQ.slice(2)];
  return <>
    <section className="ct1"><div className="w"><h1>Contact us</h1><p>WhatsApp is the quickest way to reach us. We usually reply within 24 hours.</p><Contact /></div></section>
    <div className="w ct2"><div><h2>Send a message</h2><ContactForm /></div>
      <aside><Hours /><div className="bx1"><h2>Office</h2><p>{[first, landmark, ...more].filter(Boolean).map((x, i) => <span key={i} style={{ display: "block" }}>{x}</span>)}</p>{map && <a className="btn o full" style={{ marginTop: 16 }} href={map} target="_blank" rel="noopener">Open in Maps</a>}{details.visits && <Link className="btn p full" style={{ marginTop: 12 }} href="/visit">Book a visit or video call</Link>}</div></aside></div>
    <section className="tint"><div className="w qg" style={{ margin: "0 auto" }}><div><h2>Quick answers</h2><p className="mut" style={{ margin: "8px 0 14px" }}>You may not need to wait for a reply.</p><Link className="lk" href="/help">All help topics</Link></div><div>{faq.map(([q, a]) => <details className="faq" key={q}><summary>{q}<Icon n="down" /></summary><p>{a}</p></details>)}</div></div></section>
  </>;
}
