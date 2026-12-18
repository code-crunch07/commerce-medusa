import Link from "next/link";
import { Contact } from "@/components/contact";
import { Icon } from "@/components/ui";
import { HELP } from "@/lib/format";
export const metadata = { title: "Help" };
export default function Page() {
  return <><section className="hh1"><div className="w"><h1>How can we help?</h1></div></section><div className="w page"><div className="tp">{Object.entries(HELP).map(([k, h]) => <Link key={k} href={`/help/${k}`}><Icon n={h.icon} /><span><b>{h.title}</b>{h.short}</span></Link>)}<Link href="/guides"><Icon n="zoom" /><span><b>Buying guides</b>Find the right cable or adapter</span></Link></div><h2 className="rt">Contact us</h2><Contact /></div></>;
}
