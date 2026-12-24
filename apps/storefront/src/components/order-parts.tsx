import { STAGES, type Order, type Status } from "@/lib/checkout";
import { Icon } from "./ui";

export const day = (d: string | null) => (d ? new Date(d).toLocaleDateString("en-IN", { day: "numeric", month: "short", year: "numeric" }) : "");
export const headline = (s: Status) => (s.canceled ? "Cancelled" : s.stage === 3 ? `Delivered${s.dates[3] ? ` on ${day(s.dates[3])}` : ""}` : ["We have your order", "Packed and ready to ship", "On the way to you"][s.stage]);
export const Badge = ({ s }: { s: Status }) => <span className={`os${s.stage === 3 && !s.canceled ? " dl1" : ""}`}><Icon n={s.canceled ? "x" : s.stage === 3 ? "ok" : s.stage === 2 ? "truck" : "bill"} />{s.canceled ? "Cancelled" : STAGES[s.stage]}</span>;
export const Progress = ({ s }: { s: Status }) => s.canceled ? null : <ol className="pg pg4">{STAGES.map((t, i) => <li key={t} className={i < s.stage || s.stage === 3 ? "dn" : i === s.stage ? "cu" : ""} aria-current={i === s.stage ? "step" : undefined}><i>{i <= s.stage && <Icon n="ok" />}</i><span><b>{t}</b>{i <= s.stage ? day(s.dates[i]) : i === 3 ? "Usually 1 to 5 business days" : ""}</span></li>)}</ol>;
export const Courier = ({ s }: { s: Status }) => <>{s.tracking.length ? s.tracking.map((t) => t.url ? <a key={t.number} className="lk" href={t.url} target="_blank" rel="noopener" style={{ display: "block" }}>{t.number}</a> : <span key={t.number} style={{ display: "block" }}>{t.number}</span>) : s.stage < 2 ? "Available after dispatch" : "Ask us for the courier number"}</>;
/** Returns close 7 days after delivery. */
export const canReturn = (o: Order) => !o.digital && o.status.stage === 3 && !o.status.canceled && (!o.status.dates[3] || Date.now() - +new Date(o.status.dates[3]) < 7 * 864e5);
