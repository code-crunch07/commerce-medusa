"use client";
import { useRouter } from "next/navigation";
import { createContext, useContext, useEffect, useRef, useState, useTransition } from "react";
import type { CardProduct } from "@/lib/types";
import { Card } from "./card";
import { usePanel } from "./shop";
import { Icon } from "./ui";

type Set = (c: Record<string, string>, clear?: boolean) => void;
const Ctx = createContext<{ set: Set; pending: boolean }>({ set: () => {}, pending: false });
/** Filters live in the address, so a filtered page can be shared, reloaded or reached with Back. */
export function Filterable({ children }: { children: React.ReactNode }) {
  const router = useRouter(), [pending, start] = useTransition();
  const set: Set = (c, clear) => {
    const old = new URLSearchParams(location.search), n = clear ? new URLSearchParams() : old;
    if (clear) for (const k of ["q", "from", "to", "sort"]) if (old.get(k)) n.set(k, old.get(k)!);
    if (!("show" in c)) n.delete("show");
    for (const [k, v] of Object.entries(c)) v ? n.set(k, v) : n.delete(k);
    start(() => router.replace(location.pathname + (n.size ? "?" + n : ""), { scroll: false }));
    if (!("show" in c)) { const l = document.querySelector(".list"); if (l && !document.querySelector(".flt.open")) { const top = l.getBoundingClientRect().top + scrollY - (document.getElementById("hdr")?.offsetHeight ?? 0) - 8; if (scrollY > top) scrollTo(0, Math.max(0, top)); } }
  };
  return <Ctx.Provider value={{ set, pending }}>{children}</Ctx.Provider>;
}
export const useFilters = () => useContext(Ctx);
export function SetButton({ set, clear, children, ...rest }: { set?: Record<string, string>; clear?: boolean } & Omit<React.ButtonHTMLAttributes<HTMLButtonElement>, "onClick">) {
  const f = useFilters();
  return <button type="button" {...rest} onClick={() => f.set(set ?? {}, clear)}>{children}</button>;
}
export type Group = { key: string; title: string; open?: boolean; options: { label: string; value: string; count: number; name?: string }[]; on: string[] };
export function FilterPanel({ groups, total, active }: { groups: Group[]; total: number; active: number }) {
  const { set } = useFilters(), [open, setOpen] = useState(false), ref = usePanel(open, () => setOpen(false));
  useEffect(() => { const b = document.getElementById("fo"), f = () => setOpen(true); b?.addEventListener("click", f); return () => b?.removeEventListener("click", f); }, []);
  return <div ref={ref} style={{ display: "contents" }}><form className={`flt${open ? " open" : ""}`} id="fl" aria-label="Filters" onSubmit={(e) => e.preventDefault()}>
    <div className="fclose"><span>Filters</span><button type="button" className="x" aria-label="Close filters" onClick={() => setOpen(false)}><Icon n="x" /></button></div>
    {groups.map((g) => <details key={g.key} className="fg" open={g.open !== false || g.on.length > 0}><summary>{g.title}{g.on.length > 0 && g.key !== "os" && <b>{g.on.length}</b>}<Icon n="down" /></summary>
      {g.options.map((o) => { const on = g.on.includes(o.value); return <label key={o.value}><input type="checkbox" checked={on} onChange={() => (o.name ? set({ [o.name]: on ? "" : "1" }) : set({ [g.key]: (on ? g.on.filter((x) => x !== o.value) : [...g.on, o.value]).join(",") }))} />{o.label}<span>{o.count}</span></label>; })}</details>)}
    <div className="fap"><button type="button" className="btn o" disabled={!active} onClick={() => set({}, true)}>Clear all</button><button type="button" className="btn p" onClick={() => setOpen(false)}>{total ? `Show ${total} product${total === 1 ? "" : "s"}` : "No matches"}</button></div>
  </form></div>;
}
export function Results({ products, total, sort, sorts, filters, children }: { products: CardProduct[]; total: number; sort: string; sorts: [string, string][]; filters: number; children?: React.ReactNode }) {
  const { set, pending } = useFilters(), [list, setList] = useState(false), grid = useRef<HTMLDivElement>(null);
  useEffect(() => { try { setList(localStorage.getItem("etzin_view") === "list"); } catch { /* private mode */ } }, []);
  const view = (l: boolean) => { setList(l); try { localStorage.setItem("etzin_view", l ? "list" : "grid"); } catch { /* private mode */ } };
  const left = total - products.length;
  return <>
    <div className="tl"><span role="status"><b>{total}</b> product{total === 1 ? "" : "s"}</span><button type="button" className="btn o fb" id="fo"><Icon n="tune" />Filters{filters > 0 && <b>{filters}</b>}</button>
      <label className="so"><span>Sort by</span><select aria-label="Sort by" value={sort} onChange={(e) => set({ sort: e.target.value })}>{sorts.map(([v, l]) => <option key={v} value={v}>{l}</option>)}</select></label>
      <div className="vw" role="group" aria-label="Layout"><button type="button" aria-pressed={!list} aria-label="Grid view" onClick={() => view(false)}><Icon n="grid" /></button><button type="button" aria-pressed={list} aria-label="List view" onClick={() => view(true)}><Icon n="rows" /></button></div></div>
    {children}
    {total > 0 && <div className={`grid${list ? " lst" : ""}`} id="lg" ref={grid} aria-busy={pending}>{products.map((p) => <Card key={p.id} p={p} />)}</div>}
    {total > 12 && <div className="pgn"><p>You have seen {products.length} of {total} products</p><progress max={total} value={products.length} aria-label="Products shown" />{left > 0 && <button type="button" className="btn o" disabled={pending} onClick={() => set({ show: String(products.length + 24) })}>{pending ? "Loading…" : `Show ${Math.min(24, left)} more`}</button>}</div>}
  </>;
}
