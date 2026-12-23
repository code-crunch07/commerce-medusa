import { getDetails } from "@/lib/menus";
import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Crumb } from "@/components/ui";
import { day, post, posts } from "@/lib/blog";
export const revalidate = 60;
export const generateStaticParams = () => [];
type Props = { params: Promise<{ handle: string }> };

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const p = await post((await params).handle);
  if (!p) return { title: "Post not found" };
  return { title: p.title, description: p.summary.slice(0, 160), alternates: { canonical: `/blog/${p.handle}` }, openGraph: { type: "article", title: p.title, description: p.summary, publishedTime: p.published_at, images: p.cover ? [p.cover] : undefined } };
}

export default async function Page({ params }: Props) {
  const p = await post((await params).handle);
  if (!p) notFound();
  const more = (await posts()).filter((x) => x.id !== p.id).slice(0, 3), site = process.env.NEXT_PUBLIC_SITE_URL;
  const { name: shop } = await getDetails(), data = { "@context": "https://schema.org", "@type": "BlogPosting", headline: p.title, description: p.summary, datePublished: p.published_at, image: p.cover ?? undefined, author: { "@type": p.author ? "Person" : "Organization", name: p.author ?? shop }, publisher: { "@type": "Organization", name: shop }, mainEntityOfPage: `${site}/blog/${p.handle}` };
  return <>
    <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(data).replace(/</g, "\\u003c") }} />
    <Crumb items={[["Blog", "/blog"], [p.title]]} />
    <article className="w pst">
      <header><h1>{p.title}</h1><p className="blg-meta">{p.author && <>{p.author}<span aria-hidden="true">·</span></>}<time dateTime={p.published_at}>{day(p.published_at)}</time><span aria-hidden="true">·</span>{p.minutes} min read</p></header>
      {/* eslint-disable-next-line @next/next/no-img-element */}
      {p.cover && <img className="pst-cover" src={p.cover} alt="" fetchPriority="high" />}
      {/* Cleaned by the shop server when it was saved: only headings, text, lists, links and pictures. */}
      <div className="rich" dangerouslySetInnerHTML={{ __html: p.body }} />
    </article>
    {more.length > 0 && <section className="tint"><div className="w"><div className="hd"><h2>More From The Blog</h2><Link className="lk" href="/blog">All posts</Link></div>
      <div className="blg-grid">{more.map((x) => <Link key={x.id} href={`/blog/${x.handle}`}>{/* eslint-disable-next-line @next/next/no-img-element */}<div className="blg-im">{x.cover ? <img src={x.cover} alt="" loading="lazy" /> : <span className="noim" />}</div><p className="blg-meta">{day(x.published_at)}</p><h3>{x.title}</h3></Link>)}</div></div></section>}
  </>;
}
