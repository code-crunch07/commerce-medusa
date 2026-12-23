"use client";
import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import { rs, sized } from "@/lib/format";
import type { CardProduct } from "@/lib/types";
import { useDetails } from "../details";
import { FilterPanel, SetButton, useFilters, type Group } from "../listing-parts";
import { dot } from "../product-view";
import { Icon, Photo } from "../ui";
import { Piece } from "./card";
import { See } from "./jewel-parts";
import { pieces, Styled, type Style } from "./shared";

export type Tab = { name: string; href: string; image: string | null; on: boolean };
type Props = { s: Style; title: string; text?: string; photo: string | null; head?: React.ReactNode; tabs: Tab[]; types: string[]; sub: string; colours: string[]; colour: string[]; price: string; /** The highest price here */ top: number; groups: Group[]; active: { label: string; set: Record<string, string> }[]; products: CardProduct[]; total: number; sort: string; sorts: [string, string][]; build: boolean; help: React.ReactNode };
/** A collection in the Jewellery or Fashion design. */
export function StyleListing({ s, title, text, photo, head, tabs, types, sub, colours, colour, price, top, groups, active, products, total, sort, sorts, build, help }: Props) {
  const { set, pending } = useFilters(), [worn, setWorn] = useState(false), jewel = s === "jewel", { ring } = useDetails();
  const step = top > 50000 ? 5000 : 500, hi = Math.ceil(top / step) * step, capped = /^0-(\d+)$/.exec(price)?.[1], [max, setMax] = useState(capped ? +capped : hi), wait = useRef<ReturnType<typeof setTimeout>>(undefined);
  useEffect(() => setMax(capped ? +capped : hi), [capped, hi]);
  const big = jewel && !sort && products.length > 4 && products.findIndex((p) => p.image2), list = typeof big === "number" && big > 0 ? [products[big], ...products.filter((_, i) => i !== big)] : products, left = total - products.length;
  const chips = types.length > 1 && <div className="x-chips" role="group" aria-label="Style">{["", ...types].map((t) => <SetButton key={t} className="x-chip" set={{ sub: t }} aria-pressed={sub === t}>{t || (jewel ? "Every style" : "All")}</SetButton>)}</div>;
  const order = <select aria-label="Sort by" value={sort} onChange={(e) => set({ sort: e.target.value })}>{sorts.map(([v, l]) => <option key={v} value={v}>{l}</option>)}</select>;
  const filters = <button type="button" className="x-fb" id="fo"><Icon n="tune" />Filters</button>;
  return <><Styled s={s}>
    {jewel && photo && !head ? <div className="x-sh x-over x-lt1"><img src={sized(photo, 1900)} alt="" fetchPriority="high" /><div><h1>{title}</h1>{text && <p>{text}</p>}{build && ring && <Link className="x-btn x-lt" href="/build" style={{ marginTop: 20 }}>Build your own ring</Link>}</div></div>
      : head ? null : <div className="x-shophead"><h1>{title}</h1><span>{pieces(total)}</span></div>}</Styled>
    {head}<Styled s={s}>
    {jewel ? tabs.length > 1 && <nav className="x-tabs" aria-label="Categories" style={{ "--c": tabs.length } as React.CSSProperties}>{tabs.map((t) => <Link key={t.href} href={t.href} aria-current={t.on ? "page" : undefined}><i><Photo src={t.image && sized(t.image, 160)} /></i>{t.name}</Link>)}</nav>
      : tabs.length > 1 && <nav className="x-wrap x-chips" aria-label="Categories" style={{ marginTop: 24 }}>{tabs.map((t) => <Link key={t.href} className="x-chip x-cp" href={t.href} aria-current={t.on ? "page" : undefined}>{t.name}</Link>)}</nav>}
    <div className="x-wrap list" style={{ display: "block" }}>
      <div className="x-bar">{chips || <span />}<div className="x-tb">
        {jewel && hi > step * 2 && <label className="x-rng">Up to<input type="range" min={step} max={hi} step={step} value={max} aria-label="Highest price" aria-valuetext={rs(max)} onChange={(e) => { const v = +e.target.value; setMax(v); clearTimeout(wait.current); wait.current = setTimeout(() => set({ price: v >= hi ? "" : `0-${v}` }), 300); }} /><output>{rs(max)}</output></label>}
        {!jewel && colours.length > 1 && <div className="x-sw2" role="group" aria-label="Colour">{colours.map((c) => <SetButton key={c} set={{ colour: colour.includes(c) ? colour.filter((x) => x !== c).join(",") : [...colour, c].join(",") }} aria-label={c} title={c} aria-pressed={colour.includes(c)} style={{ "--b": dot("Colour", c) } as React.CSSProperties} />)}</div>}
        {filters}{order}{jewel && products.some((p) => p.image2) && <See worn={worn} set={setWorn} />}</div></div>
      <FilterPanel groups={groups} total={total} active={active.length} />
      {active.length > 0 && <div className="x-af">{active.map((a) => <SetButton key={a.label} className="x-chip" set={a.set} aria-label={`Remove filter ${a.label}`}>{a.label}<Icon n="x" /></SetButton>)}<SetButton className="x-chip" clear>Clear all</SetButton></div>}
      <p role="status" style={{ marginBottom: 18, color: "var(--x-mut)" }}>{total ? pieces(total) : "Nothing fits those choices. Remove one to see more."}</p>
      <div className={`x-grid x-row${worn ? " x-model" : ""}${jewel && products.length === 3 ? " x-g3" : jewel && products.length < 3 ? " x-g2" : ""}`} aria-busy={pending}>{list.map((p, i) => <Piece key={p.id} s={s} p={p} big={i === 0 && typeof big === "number" && big >= 0} eager={i < 4} />)}</div>
      {left > 0 && <div className="x-more"><p>You have seen {products.length} of {total}</p><button type="button" className="x-btn x-ol" disabled={pending} onClick={() => set({ show: String(products.length + 24) })}>{pending ? "Loading…" : `Show ${Math.min(24, left)} more`}</button></div>}
    </div></Styled><div className="w" style={{ padding: "56px 0 64px" }}>{help}</div></>;
}
