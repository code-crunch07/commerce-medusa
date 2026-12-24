"use client";
import { ShopName, useKind } from "./details";
import Link from "next/link";
import { useEffect, useState } from "react";
import type { Order } from "@/lib/checkout";
import { useAccount } from "./account";
import { canReturn } from "./order-parts";

type Req = { order_id: string; status: "new" | "approved" | "declined" | "done"; kind: "refund" | "replace"; reply: string | null };
const REASONS = ["Faulty or damaged", "Wrong item received", "No longer needed", "Something else"];
const SAY = { new: "We have your request and will reply by email or phone.", approved: "Your return is approved.", declined: "We could not accept this return.", done: "Your return is complete." };
/** On an order in the account: ask for a return, or see how it is going. */
export function ReturnRequest({ o }: { o: Order }) {
  const goods = o.lines.filter((l) => !l.card);
  const reasons = [useKind().returnReason, ...REASONS];
  const { me } = useAccount(), [req, setReq] = useState<Req | null | undefined>(undefined), [open, setOpen] = useState(false), [pick, setPick] = useState<Record<string, number>>(goods.length === 1 ? { [goods[0].id]: goods[0].qty } : {}), [kind, setKind] = useState<"refund" | "replace">("refund"), [reason, setReason] = useState(""), [note, setNote] = useState(""), [busy, setBusy] = useState(false), [err, setErr] = useState("");
  useEffect(() => { let on = true; me<{ requests: Req[] }>("return-requests").then((r) => on && setReq(r.requests.find((x) => x.order_id === o.id) ?? null), () => {}); return () => { on = false; }; }, [me, o.id]);
  useEffect(() => { if (location.hash === "#return") { setOpen(true); } }, []);
  if (req) return <div className="bx1" id="return"><h2>{req.kind === "refund" ? "Return and refund" : "Replacement"}</h2><p style={{ marginTop: 8 }}>{SAY[req.status]}</p>{req.reply && <div className="rvr"><b>Message from <ShopName /></b><p className="rvb">{req.reply}</p></div>}</div>;
  if (req === undefined || !canReturn(o)) return null;
  const submit = async (e: React.FormEvent) => {
    e.preventDefault(); const items = Object.entries(pick).map(([id, quantity]) => ({ id, quantity })); if (busy) return; if (!items.length) return setErr("Choose at least one item."); if (!reason) return setErr("Choose a reason."); setBusy(true); setErr("");
    try { await me("return-requests", { body: { order_id: o.id, kind, reason, note, items } }); setReq({ order_id: o.id, status: "new", kind, reply: null }); } catch (x) { setErr((x as Error).message); setBusy(false); }
  };
  return <div className="bx1" id="return"><h2>Return or replace</h2>{!open ? <><p className="mut" style={{ margin: "8px 0 16px" }}>You can ask within 7 days of delivery. <Link className="lk" href="/help/returns">How returns work</Link></p><button className="btn o" onClick={() => setOpen(true)}>Start a return</button></>
    : <form className="form one" style={{ marginTop: 16 }} onSubmit={submit}><fieldset className="rti"><legend>Which items?</legend>{goods.map((l) => <div key={l.id}><label className="ck"><input type="checkbox" checked={!!pick[l.id]} onChange={(e) => setPick(({ [l.id]: _, ...r }) => (e.target.checked ? { ...r, [l.id]: l.qty } : r))} /><span>{l.name}{l.option && `, ${l.option}`}</span></label>{l.qty > 1 && !!pick[l.id] && <select aria-label={`How many of ${l.name}`} value={pick[l.id]} onChange={(e) => setPick({ ...pick, [l.id]: +e.target.value })}>{Array.from({ length: l.qty }, (_, i) => <option key={i} value={i + 1}>{i + 1} of {l.qty}</option>)}</select>}</div>)}</fieldset>
      <fieldset className="rti"><legend>What would you like?</legend>{([["refund", "A refund"], ["replace", "A replacement"]] as const).map(([k, t]) => <label className="ck" key={k}><input type="radio" name="kind" checked={kind === k} onChange={() => setKind(k)} />{t}</label>)}</fieldset>
      <label>Reason<select value={reason} onChange={(e) => setReason(e.target.value)}><option value="">Choose a reason</option>{reasons.map((r) => <option key={r}>{r}</option>)}</select></label><label>Anything else we should know? (optional)<textarea value={note} maxLength={1000} onChange={(e) => setNote(e.target.value)} /></label>
      {err && <p className="cerr" role="alert" style={{ margin: 0 }}>{err}</p>}<div className="row"><button className="btn p" disabled={busy}>{busy ? "Sending…" : "Send request"}</button><button type="button" className="btn o" onClick={() => setOpen(false)}>Cancel</button></div></form>}</div>;
}
