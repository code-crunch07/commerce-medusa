"use client";
import { ShopName } from "./details";
import Link from "next/link";
import { useCallback, useEffect, useState } from "react";
import { call } from "@/lib/cart-api";
import { plural } from "@/lib/format";
import { useAccount } from "./account";
import { Stars, StarPath } from "./stars";

type Review = { id: string; name: string; rating: number; title: string | null; body: string; photos: string[]; reply: string | null; created_at: string };
const WORDS = ["", "Poor", "Fair", "Good", "Very good", "Excellent"], MAX = 3;
const day = (d: string) => new Date(d).toLocaleDateString("en-IN", { day: "numeric", month: "short", year: "numeric" });
/** Makes a photo small before it is sent. Drawing it again also removes the location phones store inside photos. */
async function shrink(f: File): Promise<string> {
  const img = await createImageBitmap(f, { imageOrientation: "from-image" }), k = Math.min(1, 1400 / Math.max(img.width, img.height)), c = document.createElement("canvas");
  c.width = Math.round(img.width * k); c.height = Math.round(img.height * k); const x = c.getContext("2d")!; x.fillStyle = "#fff"; x.fillRect(0, 0, c.width, c.height); x.drawImage(img, 0, 0, c.width, c.height); img.close();
  return c.toDataURL("image/jpeg", 0.82);
}

export function Reviews({ pid, rating }: { pid: string; rating: { average: number; count: number } | null }) {
  const { customer, ready, me } = useAccount(), [l, setL] = useState<Review[] | null>(null), [count, setCount] = useState(0), [mine, setMine] = useState<{ can: boolean; status: string | null } | null>(null), [open, setOpen] = useState(false), [busy, setBusy] = useState(false);
  const load = useCallback((from: number) => { setBusy(true); call(`/store/reviews?product_id=${pid}&offset=${from}`).then((r) => { setL((o) => [...(from ? o ?? [] : []), ...r.reviews]); setCount(r.count); }, () => setL((o) => o ?? [])).finally(() => setBusy(false)); }, [pid]);
  useEffect(() => load(0), [load]);
  const who = customer?.id; useEffect(() => { if (!who) return setMine(null); let on = true; me<{ can: boolean; status: string | null }>(`reviews/mine?product_id=${pid}`).then((x) => on && setMine(x), () => {}); return () => { on = false; }; }, [who, me, pid]);
  const say = !ready ? "" : !customer ? "in" : mine?.can ? "can" : mine?.status === "pending" ? "wait" : "";
  return <section id="rv"><h2>Customer reviews</h2>
    {rating && <p className="rvs"><b>{rating.average.toFixed(1)}</b><Stars n={rating.average} /><span className="mut">{plural(rating.count, "review")}</span></p>}
    {l && !l.length && <p className="mut">No reviews yet.</p>}
    {say === "can" && !open && <button className="btn o" style={{ marginTop: 14 }} onClick={() => setOpen(true)}>Write a review</button>}
    {say === "in" && <p className="note">Bought this from us? <Link className="lk" href="/account">Log in</Link> to review it after delivery.</p>}
    {say === "wait" && <p className="note" role="status">Thank you. We will check your review before it appears here.</p>}
    {open && say === "can" && <Write pid={pid} send={(b) => me("reviews", { body: b })} done={() => { setOpen(false); setMine({ can: false, status: "pending" }); }} cancel={() => setOpen(false)} />}
    {!!l?.length && <ul className="rvl">{l.map((r) => <li key={r.id}><Stars n={r.rating} />{r.title && <h3>{r.title}</h3>}<p className="rvb">{r.body}</p>{r.photos.length > 0 && <div className="rvp">{r.photos.map((p, i) => <a key={p} href={p} target="_blank" rel="noopener"><img src={p} alt={`Photo ${i + 1} from ${r.name}`} loading="lazy" /></a>)}</div>}<p className="mut rvn">{r.name}, {day(r.created_at)}. Bought from <ShopName />.</p>{r.reply && <div className="rvr"><b>Reply from <ShopName /></b><p className="rvb">{r.reply}</p></div>}</li>)}</ul>}
    {l && l.length < count && <button className="btn o" disabled={busy} onClick={() => load(l.length)}>{busy ? "Loading…" : "Show more reviews"}</button>}
  </section>;
}
export type NewReview = { product_id: string; rating: number; title: string; body: string; photos: string[] };
export function Write({ pid, send, done, cancel }: { pid: string; send: (b: NewReview) => Promise<unknown>; done: () => void; cancel?: () => void }) {
  const [n, setN] = useState(0), [title, setTitle] = useState(""), [body, setBody] = useState(""), [photos, setPhotos] = useState<string[]>([]), [busy, setBusy] = useState(false), [err, setErr] = useState("");
  const pick = async (files: FileList | null) => { setErr(""); const out: string[] = []; for (const f of [...(files ?? [])].slice(0, MAX - photos.length)) try { out.push(await shrink(f)); } catch { setErr("We could not open one of those photos. Try a JPG or PNG."); } setPhotos((p) => [...p, ...out].slice(0, MAX)); };
  const submit = async (e: React.FormEvent) => {
    e.preventDefault(); if (busy) return; if (!n) return setErr("Choose 1 to 5 stars."); if (!body.trim()) return setErr("Write a few words about the product."); setBusy(true); setErr("");
    try { await send({ product_id: pid, rating: n, title, body, photos: photos.map((p) => p.split(",")[1]) }); done(); } catch (x) { setErr((x as Error).message); setBusy(false); }
  };
  return <form className="form one bx1 rvf" onSubmit={submit}><fieldset><legend>Your rating</legend><div className="rvi">{[1, 2, 3, 4, 5].map((i) => <label key={i} className={i <= n ? "on" : ""}><input type="radio" name={`rating-${pid}`} value={i} checked={n === i} onChange={() => setN(i)} aria-label={`${i} star${i > 1 ? "s" : ""}, ${WORDS[i]}`} /><svg viewBox="0 0 24 24" aria-hidden="true"><path d={StarPath} /></svg></label>)}<span>{WORDS[n]}</span></div></fieldset>
    <label>Title (optional)<input value={title} maxLength={100} onChange={(e) => setTitle(e.target.value)} /></label><label>Your review<textarea value={body} maxLength={2000} onChange={(e) => setBody(e.target.value)} placeholder="What do you use it with? Does it work as you expected?" /></label>
    <div><label>Photos (optional)<input type="file" accept="image/*" multiple disabled={photos.length >= MAX} onChange={(e) => { pick(e.target.files); e.target.value = ""; }} /><small className="hp">Up to 3. They are shown in public.</small></label>{photos.length > 0 && <div className="rvp">{photos.map((p, i) => <span key={i}><img src={p} alt={`Your photo ${i + 1}`} /><button type="button" className="lk" onClick={() => setPhotos(photos.filter((_, j) => j !== i))}>Remove</button></span>)}</div>}</div>
    {err && <p className="cerr" role="alert" style={{ margin: 0 }}>{err}</p>}<p className="mut" style={{ fontSize: 14 }}>We show your first name and the first letter of your last name.</p><div className="row"><button className="btn p" disabled={busy}>{busy ? "Sending…" : "Send review"}</button>{cancel && <button type="button" className="btn o" onClick={cancel}>Cancel</button>}</div></form>;
}
