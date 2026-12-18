"use client";
import Link from "next/link";
import { useState } from "react";
import { fromPrice } from "@/lib/format";
import type { CardProduct } from "@/lib/types";
import { Icon, Photo } from "./ui";
import { WaLink } from "./details";
type Props = { title: string; questions: [string, string, [string, string][]][]; answers: Record<string, { title: string; text: string; products: CardProduct[]; href: string }> };
export function GuideCheck({ title, questions, answers }: Props) {
  const [v, setV] = useState<string[]>([]), a = v[0] && v[1] ? answers[v.join("|")] : null;
  return <section className="ck1" aria-labelledby="ckh"><h2 id="ckh">{title}</h2><form onSubmit={(e) => e.preventDefault()}>{questions.map(([n, l, o], i) => <fieldset key={n}><legend>{l}</legend><div className="rc">{o.map(([x, t]) => <label key={x}><input type="radio" name={n} value={x} checked={v[i] === x} onChange={() => setV(i ? [v[0], x] : [x, v[1]])} /><span>{t}</span></label>)}</div></fieldset>)}</form>
    <div id="ckr" role="status">{a ? <><h3>{a.title}</h3><p>{a.text}</p>{a.products.length > 0 && <div className="ckp">{a.products.map((p) => <Link key={p.id} href={`/products/${p.handle}`}><Photo src={p.image} /><span>{p.name}<b>{fromPrice(p)}</b></span></Link>)}</div>}<div className="row">{a.href && <Link className="btn p" href={a.href}>See all options</Link>}<WaLink className="btn o"><Icon n="chat" />Ask us to check</WaLink></div></> : <p className="mut">Choose one answer for each question to see what you need.</p>}</div></section>;
}
