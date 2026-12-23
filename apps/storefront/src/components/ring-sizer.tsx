"use client";
import Link from "next/link";
import { useState } from "react";
import { ringSize } from "@/lib/jewellery-guides";

/** Turns a measurement in millimetres into an Indian ring size. */
export function RingSizer() {
  const [by, setBy] = useState("ring"), [v, setV] = useState(""), mm = parseFloat(v.replace(",", ".")), size = ringSize(by === "ring" ? mm * Math.PI : mm), ok = size >= 1 && size <= 36;
  return <section className="bx1 rsz" aria-labelledby="ckh"><h2 id="ckh">Find your size</h2>
    <div className="tabs" role="group" aria-label="What did you measure?">{[["ring", "Inside of a ring"], ["finger", "Around my finger"]].map(([k, t]) => <button key={k} type="button" className="chip" aria-pressed={by === k} onClick={() => { setBy(k); setV(""); }}>{t}</button>)}</div>
    <label>{by === "ring" ? "Inner width of the ring, in mm" : "Length of the paper strip, in mm"}<input inputMode="decimal" autoComplete="off" maxLength={5} placeholder={by === "ring" ? "16.6" : "52"} value={v} onChange={(e) => setV(e.target.value.replace(/[^\d.,]/g, ""))} /></label>
    <p role="status">{!v ? "Type your measurement to see your size." : ok ? <>Your Indian ring size is about <b>{size}</b>. <Link className="lk" href="/categories/rings">See rings</Link></> : mm > 0 ? `That does not look like a ${by === "ring" ? "ring" : "finger"}. Check that you measured in millimetres.` : ""}</p>
  </section>;
}
