"use client";
import { useRouter } from "next/navigation";
import { createContext, useContext, useEffect, useRef, useState, useTransition } from "react";
import type { CardProduct } from "@/lib/types";
import { useDesign } from "@/lib/use-design";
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
  const [narrow, setNarrow] = useState(false); useEffect(() => { const m = matchMedia("(max-width:960px)"), f = () => setNarrow(m.matches); f(); m.addEventListener("change", f); return () => m.removeEventListener("change", f); }, []);
  const { set } = useFilters(), top = useDesign().filters === "top" && !narrow, [open, setOpen] = useState(false), ref = usePanel(open, () => setOpen(false));
  useEffect(() => { const b = document.getElementById("fo"), f = () => setOpen(true); b?.addEventListener("click", f); return () => b?.removeEventListener("click", f); }, []);
  // Filters on top work as drop-downs: one open at a time, closed by a click elsewhere or Escape.
  useEffect(() => { if (!top) return; const shut = (e: Event) => { if (e instanceof KeyboardEvent && e.key !== "Escape") return; document.querySelectorAll<HTMLDetailsElement>("#fl .fg[open]").forEach((x) => { if (e instanceof KeyboardEvent || !x.contains(e.target as Node)) x.open = false; }); }; addEventListener("pointerdown", shut); addEventListener("keydown", shut); return () => { removeEventListener("pointerdown", shut); removeEventListener("keydown", shut); }; }, [top]);
  return <div ref={ref} style={{ display: "contents" }}><form className={`flt${open ? " open" : ""}`} id="fl" aria-label="Filters" onSubmit={(e) => e.preventDefault()}>
    <div className="fclose"><span>Filters</span><button type="button" className="x" aria-label="Close filters" onClick={() => setOpen(false)}><Icon n="x" /></button></div>
    {groups.map((g) => <details key={g.key + top} className="fg" name={top ? "flt" : undefined} open={top ? undefined : g.open !== false || g.on.length > 0}><summary>{g.title}{g.on.length > 0 && g.key !== "os" && <b>{g.on.length}</b>}<Icon n="down" /></summary>
      <div className="fgo">{g.options.map((o) => { const on = g.on.includes(o.value); return <label key={o.value}><input type="checkbox" checked={on} onChange={() => (o.name ? set({ [o.name]: on ? "" : "1" }) : set({ [g.key]: (on ? g.on.filter((x) => x !== o.value) : [...g.on, o.value]).join(",") }))} />{o.label}<span>{o.count}</span></label>; })}</div></details>)}
    <div className="fap"><button type="button" className="btn o" disabled={!active} onClick={() => set({}, true)}>Clear all</button><button type="button" className="btn p" onClick={() => setOpen(false)}>{total ? `Show ${total} product${total === 1 ? "" : "s"}` : "No matches"}</button></div>
  </form></div>;
}
export function Results({ products, total, sort, sorts, filters, children }: { products: CardProduct[]; total: number; sort: string; sorts: [string, string][]; filters: number; children?: React.ReactNode }) {
  const { set, pending } = useFilters(), [picked, setPicked] = useState<string | null>(null), design = useDesign(), list = (picked ?? design.view) === "list", grid = useRef<HTMLDivElement>(null);
  useEffect(() => { try { setPicked(localStorage.getItem("etzin_view")); } catch { /* private mode */ } }, []);
  const view = (l: boolean) => { setPicked(l ? "list" : "grid"); try { localStorage.setItem("etzin_view", l ? "list" : "grid"); } catch { /* private mode */ } };
  const left = total - products.length, more = useRef<HTMLDivElement>(null), was = useRef(design.view);
  useEffect(() => { if (was.current !== design.view) { was.current = design.view; setPicked(null); } }, [design.view]); // trying another design beats an earlier choice
  useEffect(() => { if (design.more !== "scroll" || pending || left <= 0) return; const o = new IntersectionObserver(([e]) => { if (e.isIntersecting) set({ show: String(products.length + 24) }); }, { rootMargin: "500px" }); o.observe(more.current!); return () => o.disconnect(); }, [design.more, pending, left, products.length]); // eslint-disable-line react-hooks/exhaustive-deps
  return <>
    <div className="tl"><span role="status"><b>{total}</b> product{total === 1 ? "" : "s"}</span><button type="button" className="btn o fb" id="fo"><Icon n="tune" />Filters{filters > 0 && <b>{filters}</b>}</button>
      <label className="so"><span>Sort by</span><select aria-label="Sort by" value={sort} onChange={(e) => set({ sort: e.target.value })}>{sorts.map(([v, l]) => <option key={v} value={v}>{l}</option>)}</select></label>
      <div className="vw" role="group" aria-label="Layout"><button type="button" aria-pressed={!list} aria-label="Grid view" onClick={() => view(false)}><Icon n="grid" /></button><button type="button" aria-pressed={list} aria-label="List view" onClick={() => view(true)}><Icon n="rows" /></button></div></div>
    {children}
    {total > 0 && <div className={`grid${list ? " lst" : ""}`} id="lg" ref={grid} aria-busy={pending}>{products.map((p) => <Card key={p.id} p={p} />)}</div>}
    {total > 12 && <div className="pgn" ref={more}><p>You have seen {products.length} of {total} products</p><progress max={total} value={products.length} aria-label="Products shown" />{left > 0 && <button type="button" className="btn o" disabled={pending} onClick={() => set({ show: String(products.length + 24) })}>{pending ? "Loading…" : `Show ${Math.min(24, left)} more`}</button>}</div>}
  </>;
}
