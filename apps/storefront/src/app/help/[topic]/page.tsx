import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Crumb, Icon } from "@/components/ui";
import { HELP, rs } from "@/lib/format";
import { kindOf, type Details } from "@/lib/details";
import { getDetails } from "@/lib/menus";

/** The table of delivery charges, from the delivery settings in the admin. */
const charges = ({ charge, free_over: over }: Details["delivery"]) => `<table><tr><th>Order value</th><th>Standard delivery</th></tr>${charge == null ? "<tr><td>Any</td><td>Shown at checkout</td></tr>" : !charge || over === 0 ? "<tr><td>Any</td><td>Free</td></tr>" : over == null ? `<tr><td>Any</td><td>${rs(charge)}</td></tr>` : `<tr><td>Above ${rs(over)}</td><td>Free</td></tr><tr><td>${rs(over)} or less</td><td>${rs(charge)}</td></tr>`}</table>`;
/** The help pages in the words of this shop. */
const own = (s: string, d: Details) => kindOf(d).help.reduce((t, [a, b]) => t.replaceAll(a, b), s).replaceAll("Etzin", d.name);
type Props = { params: Promise<{ topic: string }> };
export const generateStaticParams = () => Object.keys(HELP).map((topic) => ({ topic }));
export const dynamicParams = false;
export async function generateMetadata({ params }: Props): Promise<Metadata> { const h = HELP[(await params).topic]; return { title: h?.title, description: h && own(h.intro, await getDetails()) }; }
export default async function Page({ params }: Props) {
  const { topic } = await params, h = HELP[topic]; if (!h) notFound();
  const shop = await getDetails(), { email, delivery } = shop, facts = topic === "shipping" ? h.facts.flatMap<string[]>(([b, t]) => (b !== "Free" ? [[b, t]] : delivery.free_over == null ? [] : [[b, delivery.free_over ? `On orders above ${rs(delivery.free_over)}` : "On every order"]])) : h.facts;
  const html = topic === "shipping" ? h.html.replace(/<table>.*?<\/table>/s, charges(delivery)) : h.html;
  return <><Crumb items={[["Help", "/help"], [h.title]]} /><div className="w page doc hd2"><nav className="side" aria-label="Help">{Object.entries(HELP).map(([k, x]) => <Link key={k} href={`/help/${k}`} aria-current={k === topic ? "page" : undefined}><Icon n={x.icon} />{x.title}</Link>)}</nav>
    <div><article className="prose"><h1>{h.title}</h1><p className="in">{own(h.intro, shop)}</p>{facts.length > 0 && <ul className="hf">{facts.map(([b, t]) => <li key={b}><b>{b}</b>{t}</li>)}</ul>}<div dangerouslySetInnerHTML={{ __html: own(html, shop).replaceAll("etzinindia@hotmail.com", email) }} /></article>
      <h2 className="rt">Related help</h2><div className="rl">{Object.entries(HELP).filter(([k]) => k !== topic).slice(0, 3).map(([k, x]) => <Link key={k} href={`/help/${k}`}><Icon n={x.icon} /><span><b>{x.title}</b>{x.short}</span></Link>)}</div></div></div></>;
}
