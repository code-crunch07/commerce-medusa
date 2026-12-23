import content from "@/lib/content.json";
import { hoursLine, kindOf, telLink, waLink, type Details } from "@/lib/details";
import type { FooterMenus } from "@/lib/menus";
import { FooterColumn, Newsletter } from "./footer-parts";
import { CookieChoice } from "./tracking";
import { Go, Icon, Mark } from "./ui";

const SOCIAL = [["Instagram", "instagram"], ["YouTube", "youtube"], ["Facebook", "facebook"]] as const;
export function Footer({ menus, details: d }: { menus: FooterMenus; details: Details }) {
  return (
    <footer id="ftr">
      <div className="fh"><div className="w"><div><h2>{kindOf(d).ask.foot[0]}</h2><p>{kindOf(d).ask.foot[1]}</p></div><div className="fk"><a href={waLink(d)} target="_blank" rel="noopener"><Icon n="chat" /><span><b>WhatsApp</b>{d.whatsapp}</span></a><a href={telLink(d)}><Icon n="phone" /><span><b>Call</b>{d.phone}</span></a><a href={`mailto:${d.email}`}><Icon n="mail" /><span><b>Email</b>{d.email}</span></a></div></div></div>
      <div className="w ft">
        {menus.columns.map((c, i) => <FooterColumn key={i} title={c.title} links={c.links} />)}
        <div className="nl"><h2>Get new products and deals</h2><Newsletter /><p>Unsubscribe any time.</p><div className="soc">{SOCIAL.filter(([, k]) => d.social[k]).map(([t, k]) => <a key={t} href={d.social[k]!} target="_blank" rel="noopener"><Mark html={content.marks.social[t]} />{t}</a>)}</div></div>
      </div>
      <div className="fb2"><div className="w"><p>{d.address.join(", ")}<br />{hoursLine(d)}</p></div></div>
      <div className="fpay"><div className="w"><div className="rzb"><Icon n="lock" /><span>Secure payments by</span><Mark html={content.marks.razorpay} /></div><ul className="pms" aria-label="Payment methods">{content.marks.payments.map((h, i) => <li key={i} dangerouslySetInnerHTML={{ __html: h }} />)}</ul></div></div>
      {/* Shown only by the "Large shop name" footer. */}<div className="fbn" aria-hidden="true"><div className="w">{d.name}</div></div>
      <div className="fb3"><div className="w"><span>© 2026 {d.name}</span><nav aria-label="Legal">{menus.legal.map((l, i) => <Go key={i} to={l.url}>{l.label}</Go>)}<CookieChoice /></nav></div></div>
    </footer>
  );
}
