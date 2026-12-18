"use client";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useState } from "react";
import { rs } from "@/lib/format";
import type { CardProduct } from "@/lib/types";
import { CartButton } from "./card";
import { useSaved } from "./home-parts";
import { useShop } from "./shop";
import { Stars } from "./stars";
import { Icon, Photo } from "./ui";

const KEY = "etzin_compare", MAX = 4, EV = "etzin:compare";
const read = (): string[] => { try { const l = JSON.parse(localStorage.getItem(KEY) || "[]"); return Array.isArray(l) ? l.filter((x) => typeof x === "string").slice(0, MAX) : []; } catch { return []; } };
const write = (l: string[]) => { try { localStorage.setItem(KEY, JSON.stringify(l)); } catch { /* private mode */ } dispatchEvent(new Event(EV)); };
function useCompare() {
  const [l, setL] = useState<string[] | null>(null);
  useEffect(() => { const f = () => setL(read()); f(); addEventListener(EV, f); addEventListener("storage", f); return () => { removeEventListener(EV, f); removeEventListener("storage", f); }; }, []);
  return l;
}
export function CompareButton({ id, name, icon }: { id: string; name: string; icon?: boolean }) {
  const l = useCompare(), { toast } = useShop(), on = !!l?.includes(id);
  const button = <button className={icon ? "wish cmx" : "lk"} aria-pressed={on} aria-label={`Compare ${name}`} title={icon ? "Compare" : undefined} onClick={() => { const now = read(); if (on) return write(now.filter((x) => x !== id)); if (now.length >= MAX) return toast(`You can compare up to ${MAX} products. Remove one first.`); write([...now, id]); }}>{icon ? <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 5h6v14H4zM14 5h6v14h-6z" /></svg> : on ? "Added to compare" : "Compare"}</button>;
  return icon || !on || l!.length < 2 ? button : <>{button}<Link className="lk" href="/compare">See {l!.length} side by side</Link></>;
}
export function CompareBar() {
  const l = useCompare(), path = usePathname(), has = !!l?.length && /^\/(products|categories|search|deals|new|wishlist)(\/|$)/.test(path), items = useSaved(has ? l : null);
  useEffect(() => { document.body.classList.toggle("hc", has); return () => document.body.classList.remove("hc"); }, [has]);
  if (!has) return null;
  return <aside className="cmb" aria-label="Products to compare"><div className="w"><div className="cmi">{items?.filter((p) => l!.includes(p.id)).map((p) => <button key={p.id} aria-label={`Remove ${p.name} from compare`} title={p.name} onClick={() => write(read().filter((x) => x !== p.id))}><Photo src={p.image} /><Icon n="x" /></button>)}</div><span className="cmn">{l!.length === 1 ? "Add one more to compare" : `${l!.length} products`}</span><button className="lk" onClick={() => write([])}>Clear</button>{l!.length > 1 ? <Link className="btn p" href="/compare">Compare</Link> : <button className="btn p" disabled>Compare</button>}</div></aside>;
}
type Full = { card: CardProduct; specs: [string, string][]; worksWith: string[]; warranty: string; inBox: string[] };
export function ComparePage() {
  const ids = useCompare(), key = ids?.join(","), [l, setL] = useState<Full[] | null>(null), [bad, setBad] = useState(false), [same, setSame] = useState(false);
  useEffect(() => { if (key === undefined) return; if (!key) return setL([]); let on = true; setBad(false); fetch(`/api/compare?ids=${key}`).then((r) => { if (!r.ok) throw 0; return r.json(); }).then((x) => on && setL(x), () => on && setBad(true)); return () => { on = false; }; }, [key]);
  if (bad) return <div className="w page"><h1>Compare products</h1><p className="cerr" role="alert" style={{ marginTop: 20 }}>We could not load these products. Reload the page to try again.</p></div>;
  if (!l) return <div className="w page" style={{ minHeight: "60vh" }}><h1>Compare products</h1><p className="mut" role="status">Loading…</p></div>;
  if (!l.length) return <div className="w ec"><span><Icon n="grid" /></span><h1>Nothing to compare yet</h1><p>Use the Compare button on any product page or card.</p><div className="row"><Link className="btn p" href="/products">Shop all products</Link></div></div>;
  const get = (p: Full, k: string) => (k === "Works with" ? p.worksWith.join(", ") : k === "Warranty" ? p.warranty : k === "In the box" ? p.inBox.join(", ") : p.specs.find(([a]) => a === k)?.[1]) ?? "";
  const names = [...new Set([...l.flatMap((p) => p.specs.map(([a]) => a)), "Works with", "Warranty", "In the box"])].map((k) => ({ k, v: l.map((p) => get(p, k)) })).filter((r) => r.v.some(Boolean));
  // What most products share comes first: those rows can really be compared.
  const rows = names.map((r) => ({ ...r, n: r.v.filter(Boolean).length, eq: new Set(r.v.map((x) => x.toLowerCase().trim())).size === 1 })).filter((r) => !same || !r.eq).sort((a, b) => b.n - a.n);
  return <div className="w page"><div className="oh"><h1>Compare products</h1>{l.length > 1 && <label className="cdf"><input type="checkbox" checked={same} onChange={(e) => setSame(e.target.checked)} />Show differences only</label>}</div>
    <div className="cpt" tabIndex={0} role="region" aria-label="Comparison table"><table><thead><tr><td />{l.map(({ card: p }) => <th key={p.id} scope="col"><Link href={`/products/${p.handle}`}><Photo src={p.image} /><span>{p.name}</span></Link><b className="price">{p.lo < p.hi && <small>From </small>}{rs(p.lo)}</b><CartButton p={p} /><button className="lk" onClick={() => write(read().filter((x) => x !== p.id))} aria-label={`Remove ${p.name}`}>Remove</button></th>)}</tr></thead>
      <tbody>{l.some((p) => p.card.rating) && <tr><th scope="row">Reviews</th>{l.map(({ card: p }) => <td key={p.id}>{p.rating ? <Stars n={p.rating.average} count={p.rating.count} /> : "No reviews yet"}</td>)}</tr>}{rows.map((r) => <tr key={r.k} className={r.eq || l.length < 2 ? "" : "df"}><th scope="row">{r.k}</th>{r.v.map((v, i) => <td key={i}>{v || <span className="mut">Not listed</span>}</td>)}</tr>)}</tbody></table></div></div>;
}
