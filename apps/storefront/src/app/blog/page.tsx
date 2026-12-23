import { ShopName } from "@/components/details";
import { getDetails } from "@/lib/menus";
import Link from "next/link";
import { Photo } from "@/components/ui";
import { day, posts } from "@/lib/blog";
export const generateMetadata = async () => ({ title: "Blog", description: `Ideas, buying advice and news from ${(await getDetails()).name}.`, alternates: { canonical: "/blog" } });
export const revalidate = 60;

export default async function Page() {
  const list = await posts(), [first, ...rest] = list;
  return <>
    <section className="ghr"><div className="w"><h1><ShopName /> Blog</h1><p>Ideas, buying advice and shop news.</p></div></section>
    <div className="w blg">
      {!first ? <p className="mut blg-none">No posts yet. Our first one is on its way.</p> : <>
        <Link className="blg-top" href={`/blog/${first.handle}`}>
          <div className="blg-im"><Photo src={first.cover} eager /></div>
          <div><p className="blg-meta">{day(first.published_at)}<span aria-hidden="true">·</span>{first.minutes} min read</p><h2>{first.title}</h2>{first.summary && <p className="blg-sum">{first.summary}</p>}<span className="lk">Read the post</span></div>
        </Link>
        {rest.length > 0 && <div className="blg-grid">{rest.map((p) => <Link key={p.id} href={`/blog/${p.handle}`}>
          <div className="blg-im"><Photo src={p.cover} /></div>
          <p className="blg-meta">{day(p.published_at)}<span aria-hidden="true">·</span>{p.minutes} min read</p><h3>{p.title}</h3>{p.summary && <p className="blg-sum">{p.summary}</p>}
        </Link>)}</div>}
      </>}
    </div>
  </>;
}
