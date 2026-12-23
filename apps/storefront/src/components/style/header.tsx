"use client";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { qs } from "@/lib/format";
import type { HeaderMenus } from "@/lib/menus";
import type { CardProduct } from "@/lib/types";
import { useDesign } from "@/lib/use-design";
import { useDetails, useKind } from "../details";
import { Header, MenuDrawer, type NavCategory } from "../header";
import { useShop } from "../shop";
import { SideCart } from "../side-cart";
import { Icon, Photo } from "../ui";
import { from, Styled, type Style } from "./shared";

type Props = { cats: NavCategory[]; menus: HeaderMenus };
/** The header of the shop design in use. */
export function ShopHeader(p: Props) {
  const { style } = useDesign(), path = usePathname();
  return style === "classic" ? <Header {...p} /> : <StyleHeader key={style} s={style} {...p} />;
}
function StyleHeader({ s, cats, menus }: Props & { s: Style }) {
  const { name, ring } = useDetails(), { cart, wish, openCart } = useShop(), path = usePathname(), router = useRouter(), jewel = s === "jewel";
  const [on, setOn] = useState(-1), [seek, setSeek] = useState(false), [menu, setMenu] = useState(false), [far, setFar] = useState(false), hdr = useRef<HTMLElement>(null), glass = useRef<HTMLButtonElement>(null), t = useRef<ReturnType<typeof setTimeout>>(undefined);
  const bar = cats.filter((c) => c.bar), nav = bar.length ? bar : cats.slice(0, 6), c = nav[on], n = cart?.count ?? 0;
  useEffect(() => { setOn(-1); setSeek(false); setMenu(false); }, [path]);
  useEffect(() => { const f = () => document.documentElement.style.setProperty("--hh", hdr.current!.offsetHeight + "px"), o = new ResizeObserver(f); o.observe(hdr.current!); return () => o.disconnect(); }, []);
  useEffect(() => { const f = () => setFar(scrollY > 80); f(); addEventListener("scroll", f, { passive: true }); return () => removeEventListener("scroll", f); }, []);
  useEffect(() => { const f = (e: KeyboardEvent) => { if (e.key !== "Escape") return; setOn(-1); setSeek((x) => { if (x) glass.current?.focus(); return false; }); }; addEventListener("keydown", f); return () => removeEventListener("keydown", f); }, []);
  const later = (i: number, ms: number) => { clearTimeout(t.current); t.current = setTimeout(() => setOn(i), ms); };
  return <><Styled s={s}>
    <header id="hdr" ref={hdr} className={`x-head${far || on >= 0 || seek ? " x-solid" : ""}`} onPointerLeave={(e) => e.pointerType === "mouse" && later(-1, 200)} onBlur={(e) => { if (!e.currentTarget.contains(e.relatedTarget)) setOn(-1); }}>
      <div className="x-wrap x-r1">
        <div><nav aria-label="Main">{nav.map((x, i) => <Link key={x.handle} href={`/categories/${x.handle}`} className={on === i ? "x-on" : undefined} aria-current={path === `/categories/${x.handle}` ? "page" : undefined}
          onPointerEnter={(e) => { if (jewel && e.pointerType === "mouse") { setSeek(false); later(i, on < 0 ? 120 : 40); } }} onFocus={(e) => { if (jewel && e.target.matches(":focus-visible")) setOn(i); }} onClick={() => { clearTimeout(t.current); setOn(-1); }}>{x.short}</Link>)}{!jewel && <Link href="/products">Everything</Link>}</nav>
          <button className="x-ic x-mb" aria-label="Open menu" onClick={() => setMenu(true)}><Icon n="menu" /></button></div>
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <Link className="x-logo" href="/">{menus.logo ? <img src={menus.logo} alt={`${name} home`} /> : name}</Link>
        <div className="x-ics" onPointerEnter={() => later(-1, 60)}>{jewel && ring && <Link className="x-nb" href="/build">Build a ring</Link>}
          <button className="x-ic" ref={glass} aria-label="Search" aria-expanded={seek} onClick={() => { setOn(-1); setSeek(!seek); }}><Icon n="search" /></button>
          <Link className="x-ic x-acc" href="/account" aria-label="Account"><Icon n="user" /></Link>
          <Link className="x-ic" href="/wishlist" aria-label={`Wishlist, ${wish.length} saved`}><Icon n="heart" /><b>{wish.length || ""}</b></Link>
          <button className="x-ic" id="cl" aria-haspopup="dialog" aria-label={`Cart, ${n} item${n === 1 ? "" : "s"}`} onClick={(e) => { setOn(-1); if (path === "/cart") router.push("/cart"); else openCart(e.currentTarget); }}><Icon n="cart" /><b>{n || ""}</b></button></div>
      </div>
      {c && <Mega c={c} />}
      {seek && <Seek cats={cats} close={() => { setSeek(false); glass.current?.focus(); }} />}
    </header>
  </Styled>
    {menu && <MenuDrawer cats={cats} menus={menus} close={() => setMenu(false)}>{ring && <Link href="/build">Build a ring</Link>}</MenuDrawer>}
    <SideCart />
  </>;
}
const Mega = ({ c }: { c: NavCategory }) => { const all = `/categories/${c.handle}`, sub = (t: string) => `${all}${qs({ sub: t })}`, big = c.feature?.image2 ?? c.feature?.image ?? c.types[0]?.image ?? null, tiles = c.types.filter((t) => t.image).slice(0, 3); return (
  <div className="x-mega"><Link className="x-f x-shade" href={all}><Photo src={big} /><span>All {c.name}</span></Link>
    {tiles.map((t) => <Link key={t.name} className="x-m" href={sub(t.name)}><i><Photo src={t.image} /></i>{t.name}</Link>)}{Array.from({ length: 3 - tiles.length }, (_, i) => <span key={i} />)}
    <ul><li><h3>By style</h3></li>{c.types.slice(0, 7).map((t) => <li key={t.name}><Link href={sub(t.name)}>{t.name}</Link></li>)}</ul></div>); };

/** Search across the whole width. Results appear as photos while typing. */
function Seek({ cats, close }: { cats: NavCategory[]; close: () => void }) {
  const words = useKind().search, router = useRouter(), box = useRef<HTMLInputElement>(null), [v, setV] = useState(""), [res, setRes] = useState<CardProduct[] | null>(null), q = v.trim();
  useEffect(() => { box.current?.focus(); }, []);
  useEffect(() => {
    if (q.length < 2) return setRes(null);
    const c = new AbortController(), t = setTimeout(() => fetch(`/api/suggest${qs({ q })}`, { signal: c.signal }).then((r) => r.json()).then((j) => setRes(j.items)).catch(() => {}), 120);
    return () => { clearTimeout(t); c.abort(); };
  }, [q]);
  const list = res ?? cats.flatMap((c) => c.feature ?? []).slice(0, 6);
  return <div className="x-seek"><form role="search" onSubmit={(e) => { e.preventDefault(); if (q) { close(); router.push(`/search${qs({ q })}`); } }}><input ref={box} type="search" placeholder="What are you looking for?" aria-label="Search products" autoComplete="off" value={v} onChange={(e) => setV(e.target.value)} /><button type="button" className="x-ic" aria-label="Close search" onClick={close}><Icon n="x" /></button></form>
    <div className="x-res" role="status">{list.length ? list.map((p) => <Link key={p.id} href={`/products/${p.handle}`} onClick={close}><i><Photo src={p.image} /></i>{p.name}<br />{from(p)}</Link>) : <p>Nothing matches that. {words.none}</p>}</div></div>;
}
