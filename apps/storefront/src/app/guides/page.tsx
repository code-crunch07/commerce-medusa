import Link from "next/link";
import { Photo } from "@/components/ui";
import { getCatalogue } from "@/lib/catalogue";
import { GUIDES, qs } from "@/lib/format";
import { guideChecks } from "@/lib/guide-checks";
import { AskUs } from "@/components/details";
export const metadata = { title: "Buying guides" };
export const revalidate = 60;
const PORTS = [["HDMI", "Sends picture and sound. Used on most TVs, monitors, consoles and laptops."], ["USB-C", "Small oval port. Some can charge, send data and send video. Some cannot."], ["DisplayPort", "Mostly on computers and monitors. One corner of the plug is cut off."], ["VGA", "Older blue port with 15 pins. Sends picture only, with no sound."], ["DVI", "Older white port with many pins. Found on older monitors and graphics cards."], ["Optical", "Square port with a small door. Sends sound only."]];
export default async function Page() {
  const checks = guideChecks((await getCatalogue()).products), mins = (h: string) => Math.max(1, Math.round(h.replace(/<[^>]+>/g, " ").split(/\s+/).length / 200));
  return <><section className="ghr"><div className="w"><h1>Buying guides</h1><p>Answer two questions and we will show you what fits. No technical knowledge needed.</p></div></section><div className="w page">
    <div className="gg">{Object.entries(GUIDES).map(([k, g]) => <Link key={k} href={`/guides/${k}`}><div><Photo src={checks[k].image?.image ?? null} /></div><span><h3 className={/(^|\s)[a-z][A-Z]/.test(g.title) ? "asis" : undefined}>{g.title}</h3><p>{g.intro}</p><em>{mins(g.html)} min read, with {/^[aeiou]/i.test(checks[k].label) ? "an" : "a"} {checks[k].label.toLowerCase()}</em></span></Link>)}</div>
    <h2 className="rt">What port is this?</h2><div className="pt">{PORTS.map(([n, t]) => <Link key={n} href={`/search${qs({ q: n })}`}><b>{n}</b><p>{t}</p><span>See {n} products</span></Link>)}</div><AskUs style={{ marginTop: 36 }}  title="Still not sure?" text="Send us a photo of your ports on WhatsApp" /></div></>;
}
