"use client";
import { useDetails, useKind } from "./details";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { fromPrice, qs, rs } from "@/lib/format";
import type { HeaderMenus } from "@/lib/menus";
import type { CardProduct } from "@/lib/types";
import { useDesign } from "@/lib/use-design";
import { useAccount } from "./account";
import { PriceLine } from "./card";
import { usePanel, useShop } from "./shop";
import { SideCart } from "./side-cart";
import { Go, Icon, Photo } from "./ui";

export type NavCategory = { handle: string; name: string; short: string; bar: boolean; count: number; types: { name: string; count: number; image: string | null }[]; feature: CardProduct | null; best: boolean };

const Panel = ({ c }: { c: NavCategory }) => <>
  <div className="mh"><h3>{c.name}</h3><Link className="lk" href={`/categories/${c.handle}`}>Shop all {c.count}</Link></div>
  <div className="mb2">
    <ul className="subs">{c.types.map((t) => <li key={t.name}><Link href={`/categories/${c.handle}${qs({ sub: t.name })}`}><i>{t.image && <Photo src={t.image} />}</i><div>{t.name}<span>{t.count} product{t.count > 1 ? "s" : ""}</span></div></Link></li>)}</ul>
    {c.feature && <Link className="feat" href={`/products/${c.feature.handle}`}><span className="mut">{c.best ? "Best seller" : "Featured"}</span><Photo src={c.feature.image} /><b>{c.feature.name}</b><span className="price"><PriceLine p={c.feature} /></span></Link>}
  </div>
</>;

function Search() {
  const words = useKind().search, POPULAR = words.popular, router = useRouter(), path = usePathname(), box = useRef<HTMLDivElement>(null);
  const [v, setV] = useState(""), [open, setOpen] = useState(false), [on, setOn] = useState(-1), [res, setRes] = useState<{ q: string; count: number; items: CardProduct[] } | null>(null);
  const q = v.trim();
  useEffect(() => { setOpen(false); if (path !== "/search") setV(""); else setV(new URLSearchParams(location.search).get("q") ?? ""); }, [path]);
  useEffect(() => {
    setOn(-1); if (q.length < 2) return setRes(null);
    const c = new AbortController(), t = setTimeout(() => fetch(`/api/suggest${qs({ q })}`, { signal: c.signal }).then((r) => r.json()).then((j) => setRes({ q, ...j })).catch(() => {}), 120);
    return () => { clearTimeout(t); c.abort(); };
  }, [q]);
  useEffect(() => { const f = (e: PointerEvent) => { if (!box.current?.contains(e.target as Node)) setOpen(false); }; addEventListener("pointerdown", f); return () => removeEventListener("pointerdown", f); }, []);
  const go = (h: string) => { setOpen(false); (document.activeElement as HTMLElement)?.blur(); router.push(h); };
  const links = q.length < 2 ? POPULAR.map((t) => `/search${qs({ q: t })}`) : res?.items.length ? [...res.items.map((p) => `/products/${p.handle}`), `/search${qs({ q })}`] : [];
  return (
    <div className="search" ref={box}>
      <form role="search" onSubmit={(e) => { e.preventDefault(); if (on >= 0 && links[on]) go(links[on]); else if (q) go(`/search${qs({ q })}`); }}>
        <Icon n="search" />
        <input id="s" type="search" aria-label="Search products" placeholder={words.hint} autoComplete="off" role="combobox" aria-expanded={open} aria-controls="sg" value={v}
          onChange={(e) => { setV(e.target.value); setOpen(true); }} onFocus={() => setOpen(true)}
          onKeyDown={(e) => { if (e.key === "Escape") setOpen(false); if ((e.key === "ArrowDown" || e.key === "ArrowUp") && links.length) { e.preventDefault(); setOn((on + (e.key === "ArrowDown" ? 1 : -1) + links.length) % links.length); } }} />
        <button className="go">Search</button>
      </form>
      <div className="sug" id="sg" hidden={!open || (q.length > 1 && !res)} onClick={(e) => (e.target as HTMLElement).closest("a") && setOpen(false)}>
        {q.length < 2 ? <><p className="sh">Popular searches</p><div className="tabs">{POPULAR.map((t, i) => <Link key={t} className={`chip${on === i ? " on" : ""}`} href={links[i]}>{t}</Link>)}</div></>
          : res?.items.length ? <>{res.items.map((p, i) => <Link key={p.id} className={on === i ? "on" : ""} href={`/products/${p.handle}`}>{p.image && <Photo src={p.image} />}<span>{p.name}</span><b>{fromPrice(p)}</b></Link>)}<Link className={`all${on === res.items.length ? " on" : ""}`} href={`/search${qs({ q })}`}>See all {res.count} results</Link></>
            : <p style={{ padding: 10 }}>No matches for “{q}”. {words.none}</p>}
      </div>
    </div>
  );
}

/** The menu that slides in on phones, shared by every shop design. */
export function MenuDrawer({ cats, menus, close, children }: { cats: NavCategory[]; menus: HeaderMenus; close: () => void; children?: React.ReactNode }) {
  const drawer = usePanel(true, close);
  return <div id="lay"><div className="veil" onClick={close} /><div className="drawer" ref={drawer} role="dialog" aria-modal="true" aria-label="Menu" onClick={(e) => (e.target as HTMLElement).closest("a") && close()}>
      <div className="h">Menu<button className="x" aria-label="Close menu" onClick={close}><Icon n="x" /></button></div>
      {menus.first.map((l, i) => <Go key={i} to={l.url}>{l.label}</Go>)}
      {cats.map((c) => <details key={c.handle}><summary>{c.name}<Icon n="down" /></summary><Link href={`/categories/${c.handle}`}><b>All {c.name}</b><span>{c.count}</span></Link>{c.types.map((x) => <Link key={x.name} href={`/categories/${c.handle}${qs({ sub: x.name })}`}>{x.name}<span>{x.count}</span></Link>)}</details>)}
      {children}
      {menus.last.map((l, i) => <Go key={i} to={l.url}>{l.label}</Go>)}
    </div></div>;
}

export function Header({ cats, menus }: { cats: NavCategory[]; menus: HeaderMenus }) {
  const bar = cats.filter((c) => c.bar), [before, code, after] = menus.offer;
  const design = useDesign(), router = useRouter(), { customer } = useAccount(), { name } = useDetails();
  const { cart, wish, openCart } = useShop(), path = usePathname(), hdr = useRef<HTMLElement>(null), t = useRef<ReturnType<typeof setTimeout>>(undefined), touch = useRef(false);
  const [mega, setMega] = useState(-1), [rail, setRail] = useState(0), [menu, setMenu] = useState(false);
  useEffect(() => { clearTimeout(t.current); setMega(-1); setMenu(false); }, [path]);
  useEffect(() => { const f = () => document.documentElement.style.setProperty("--hh", hdr.current!.offsetHeight + "px"), o = new ResizeObserver(f); o.observe(hdr.current!); return () => o.disconnect(); }, []);
  useEffect(() => {
    if (mega < 0) return;
    const k = (e: KeyboardEvent) => { if (e.key === "Escape") { hdr.current?.querySelector<HTMLElement>(`[data-m="${mega}"]`)?.focus(); setMega(-1); } };
    const d = (e: PointerEvent) => { if (!(e.target as HTMLElement).closest(".nav")) setMega(-1); };
    addEventListener("keydown", k); addEventListener("pointerdown", d); return () => { removeEventListener("keydown", k); removeEventListener("pointerdown", d); };
  }, [mega]);
  const later = (f: () => void, ms: number) => { clearTimeout(t.current); t.current = setTimeout(f, ms); };
  /* Opens on hover; the first tap or Enter opens it too, the second follows the link. */
  const trig = (i: number) => design.mega === "off" ? {} : ({
    "data-m": i, "aria-expanded": mega === i,
    onPointerEnter: (e: React.PointerEvent) => { if (e.pointerType === "mouse") later(() => { setMega(i); setRail(0); }, mega < 0 ? 120 : 60); },
    onPointerDown: (e: React.PointerEvent) => { touch.current = e.pointerType !== "mouse"; },
    onClick: (e: React.MouseEvent) => { clearTimeout(t.current); if ((touch.current || e.detail === 0) && mega !== i) { e.preventDefault(); setMega(i); setRail(0); } else setMega(-1); touch.current = false; },
    onKeyDown: (e: React.KeyboardEvent) => { if (e.key === "ArrowDown") { e.preventDefault(); setMega(i); requestAnimationFrame(() => document.querySelector<HTMLElement>("#mg a")?.focus()); } },
  });
  const cur = (h: string) => (path === h ? "cur" : ""), n = cart?.count ?? 0;
  const bottom: [string, string, string][] = [["/", "home", "Home"], ["", "grid", "Categories"], ["/deals", "tag", "Deals"], ["/wishlist", "heart", "Wishlist"], ["/account", "user", "Account"]];
  const badge = (c: string, x: number) => <span className={`n ${c}`} hidden={!x}>{x}</span>;
  return <>
    <div className="top"><div className="w"><p>{menus.text} {before + code && <span className={menus.text ? undefined : "only"}>{before}{code && <b>{code}</b>}{after}</span>}</p><nav aria-label="Support">{menus.top.map((l, i) => <Go key={i} to={l.url}>{l.label}</Go>)}</nav></div></div>
    <header id="hdr" ref={hdr}>
      <div className="w bar">
        <button className="burger" aria-label="Open menu" onClick={() => setMenu(true)}><Icon n="menu" /></button>
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <Link className="logo" href="/">{menus.logo ? <img src={menus.logo} width={400} height={119} alt={`${name} home`} /> : <b>{name}</b>}</Link>
        <Search />
        <div className="acts">
          <Link className="dk" href="/account"><Icon n="user" /><span>{customer?.name.split(" ")[0].slice(0, 12) || "Account"}</span></Link>
          <Link className="dk" href="/wishlist"><em><Icon n="heart" />{badge("wn", wish.length)}</em><span>Wishlist</span></Link>
          <a href="/cart" id="cl" className="cl" role="button" aria-haspopup="dialog" aria-label={`Cart, ${n} item${n === 1 ? "" : "s"}`} onClick={(e) => { if (e.metaKey || e.ctrlKey || e.shiftKey) return; e.preventDefault(); setMega(-1); if (path === "/cart" || path === "/checkout") router.push("/cart"); else openCart(e.currentTarget); }}><em><Icon n="cart" />{badge("cn", n)}</em><span id="ct">{cart && n ? rs(cart.items) : "Cart"}</span></a>
        </div>
      </div>
      <nav className="nav" aria-label="Main" onPointerLeave={(e) => e.pointerType === "mouse" && later(() => setMega(-1), 220)}>
        <div className="w">
          <Link className="allc" href="/products" {...trig(0)}><Icon n="grid" />All categories<Icon n="down" /></Link>
          <ul className="t">{bar.map((c, i) => <li key={c.handle}><Link className={cur(`/categories/${c.handle}`)} href={`/categories/${c.handle}`} {...trig(i + 1)}>{c.short}<Icon n="down" /></Link></li>)}</ul>
          <ul className="t r" onPointerEnter={() => later(() => setMega(-1), 60)}>{menus.main.map((l, i) => <li key={i}>{l.url === "/deals" ? <Link className={`deal ${cur(l.url)}`} href={l.url}><Icon n="tag" />{l.label}</Link> : l.url[0] === "/" ? <Link className={cur(l.url)} href={l.url}>{l.label}</Link> : <Go to={l.url}>{l.label}</Go>}</li>)}</ul>
        </div>
        <div className="mega" id="mg" hidden={mega < 0} onPointerEnter={() => clearTimeout(t.current)} onClick={(e) => (e.target as HTMLElement).closest("a") && setMega(-1)}>
          {mega === 0 && <div className="w rail"><ul role="list">{cats.map((c, i) => <li key={c.handle}><Link href={`/categories/${c.handle}`} className={rail === i ? "on" : ""} onPointerEnter={(e) => e.pointerType === "mouse" && later(() => setRail(i), 90)} onFocus={() => setRail(i)}>{c.name}<Icon n="right" /></Link></li>)}</ul><div id="rp"><Panel c={cats[rail]} /></div></div>}
          {mega > 0 && <div className="w"><Panel c={bar[mega - 1]} /></div>}
        </div>
      </nav>
    </header>
    <nav id="bot" aria-label="Quick links">{bottom.map(([h, i, l]) => h ? <Link key={l} href={h} className={cur(h)}><em><Icon n={i} />{i === "heart" && badge("wn", wish.length)}</em>{l}</Link> : <button key={l} onClick={() => setMenu(true)}><em><Icon n={i} /></em>{l}</button>)}</nav>
    {menu && <MenuDrawer cats={cats} menus={menus} close={() => setMenu(false)} />}
    <SideCart />
  </>;
}
