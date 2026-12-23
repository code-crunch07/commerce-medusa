import content from "@/lib/content.json";
import { hoursLine, telLink, waLink, type Details } from "@/lib/details";
import type { FooterMenus } from "@/lib/menus";
import { CookieChoice } from "../tracking";
import { Go, Mark } from "../ui";
import { SignUp } from "./parts";
import { Styled, type Style } from "./shared";

const SOCIAL = [["Instagram", "instagram"], ["YouTube", "youtube"], ["Facebook", "facebook"]] as const;
export const StyleFooter = ({ s, menus, details: d }: { s: Style; menus: FooterMenus; details: Details }) => <Styled s={s}>
  <footer className="x-foot" id="ftr">
    <div className="x-f1">
      <div><h2>{s === "fashion" && d.offer ? `${d.offer.text[0].toUpperCase()}${d.offer.text.slice(1)} With ${d.offer.code}` : "Hear About New Pieces First"}</h2><SignUp />
        <p className="x-soc">{SOCIAL.filter(([, k]) => d.social[k]).map(([t, k]) => <a key={t} href={d.social[k]!} target="_blank" rel="noopener">{t}</a>)}</p></div>
      {menus.columns.map((c, i) => <div key={i}><h3>{c.title}</h3><ul>{c.links.map((l, j) => <li key={j}><Go to={l.url}>{l.label}</Go></li>)}</ul></div>)}
    </div>
    <div className="x-f2"><p>{d.address.join(", ")}<br />{hoursLine(d)}</p><p><a href={waLink(d)} target="_blank" rel="noopener">WhatsApp {d.whatsapp}</a><br /><a href={telLink(d)}>Call {d.phone}</a><br /><a href={`mailto:${d.email}`}>{d.email}</a></p>
      <ul className="x-pay" aria-label="Payment methods">{content.marks.payments.map((h, i) => <li key={i}><Mark html={h} /></li>)}</ul></div>
    <div className="x-f3"><span>© {new Date().getFullYear()} {d.name}</span><nav aria-label="Legal">{menus.legal.map((l, i) => <Go key={i} to={l.url}>{l.label}</Go>)}<CookieChoice /></nav></div>
    {s === "jewel" && <div className="x-word" aria-hidden="true" style={{ "--n": Math.max(6, d.name.length) } as React.CSSProperties}>{d.name}</div>}
  </footer>
</Styled>;
