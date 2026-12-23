"use client";
import Link from "next/link";
import { useState } from "react";
import { SIZE_CHARTS } from "@/lib/fashion-guides";

/** Turns one body measurement into a clothing size. */
export function SizeFinder() {
  const [who, setWho] = useState("women"), [v, setV] = useState(""), c = SIZE_CHARTS[who], n = parseFloat(v.replace(",", ".")), hit = n >= c.min ? c.rows.find((r) => n <= r[1]) : undefined, top = c.rows[c.rows.length - 1];
  return <section className="bx1 rsz" aria-labelledby="ckh"><h2 id="ckh">Find your size</h2>
    <div className="tabs" role="group" aria-label="Who is it for?">{Object.entries(SIZE_CHARTS).map(([k, x]) => <button key={k} type="button" className="chip" aria-pressed={who === k} onClick={() => { setWho(k); setV(""); }}>{x.name}</button>)}</div>
    <label>{c.ask}<input inputMode="decimal" autoComplete="off" maxLength={5} placeholder={String(c.rows[1][1] - 1)} value={v} onChange={(e) => setV(e.target.value.replace(/[^\d.,]/g, ""))} /></label>
    <p role="status">{!v ? "Type your measurement to see your size." : hit ? <>Your size is about <b>{hit[0]}</b>. <Link className="lk" href={`/categories/${who}?size=${encodeURIComponent(hit[0])}`}>See clothes in {hit[0]}</Link></> : n > top[1] ? `Our largest size here is ${top[0]}. Message us and we will check what we can do.` : n > 0 ? `Check that you measured in ${c.unit}.` : ""}</p>
  </section>;
}
