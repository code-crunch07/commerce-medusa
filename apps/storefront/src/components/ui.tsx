import Link from "next/link";
import content from "@/lib/content.json";
import { RingPic } from "./style/ring-pic";

export type IconName = keyof typeof content.icons;
export const Icon = ({ n }: { n: IconName | string }) => (
  <svg viewBox="0 0 24 24" aria-hidden="true" dangerouslySetInnerHTML={{ __html: (content.icons as Record<string, string>)[n] }} />
);
export const Mark = ({ html }: { html: string }) => <span style={{ display: "contents" }} dangerouslySetInnerHTML={{ __html: html }} />;
export const Photo = ({ src, alt = "", eager }: { src: string | null; alt?: string; eager?: boolean }) =>
  src?.startsWith("ring:") ? <RingPic code={src.slice(5)} />
  : src === "gift:" ? <span className="gcp"><Icon n="gift" /></span>
  // eslint-disable-next-line @next/next/no-img-element
  : src ? <img src={src} alt={alt} loading={eager ? "eager" : "lazy"} fetchPriority={eager ? "high" : undefined} /> : <span className="noim">Photo coming soon</span>;
/** For a product photo that grows while the mouse is over it (class "hzm"): the spot under the mouse stays in view. */
export const follow = (e: React.MouseEvent<HTMLElement>) => { const im = e.currentTarget.querySelector("img"), r = e.currentTarget.getBoundingClientRect(); if (im) im.style.transformOrigin = `${((e.clientX - r.left) / r.width) * 100}% ${((e.clientY - r.top) / r.height) * 100}%`; };
/** A link from a menu: our own pages open here, other sites in a new tab. */
export const Go = ({ to, children }: { to: string; children: React.ReactNode }) => to[0] === "/" && to !== "/whatsapp" ? <Link href={to}>{children}</Link> : <a href={to} target="_blank" rel="noopener">{children}</a>;
export const Crumb = ({ items }: { items: [string, string?][] }) => (
  <nav className="crumb w" aria-label="Breadcrumb">
    <Link href="/">Home</Link>
    {items.map(([t, h]) => <span key={t}> / {h ? <Link href={h}>{t}</Link> : t}</span>)}
  </nav>
);
