import { Text } from "@medusajs/ui"
import { useState } from "react"
import { rupees } from "./quotes"

type Day = { day: string; total: number; orders: number }
const name = (d: string, long = false) => d.length === 7 ? new Date(`${d}-01T00:00:00`).toLocaleDateString("en-IN", { month: long ? "long" : "short", year: "numeric" }) : new Date(`${d}T00:00:00`).toLocaleDateString("en-IN", long ? { weekday: "short", day: "numeric", month: "short" } : { day: "numeric", month: "short" })
/** A round number just above the highest day. */
const ceil = (n: number) => { const p = 10 ** Math.floor(Math.log10(n)); return [1, 2, 2.5, 5, 10].map((k) => k * p).find((x) => x >= n)! }
const short = (n: number) => (n >= 100_000 ? `₹${n / 100_000} lakh` : rupees(n))
/** One bar per day, or per month for a long period. Point at a bar, or move with the arrow keys, to read it. */
export function SalesChart({ days, none = "No sales in the last 30 days. Paid orders show here day by day.", today = true }: { days: Day[]; none?: string; today?: boolean }) {
  const [on, setOn] = useState<number | null>(null), high = Math.max(...days.map((d) => d.total)), top = high ? ceil(high) : 0, d = on === null ? null : days[on]
  if (!top) return <div className="etz-nosales"><Text size="small" className="text-ui-fg-subtle">{none}</Text></div>
  const n = days.length, marks = [...new Set(n < 5 ? days.map((_, i) => i) : [0, Math.round((n - 1) / 3), Math.round(((n - 1) * 2) / 3), n - 1])]
  return (
    <figure className="etz-chart">
      <div className="etz-plot" role="img" tabIndex={0} aria-label={`Sales over time. Highest bar ${rupees(high)}.`} onPointerLeave={() => setOn(null)} onBlur={() => setOn(null)}
        onKeyDown={(e) => { const s = e.key === "ArrowRight" ? 1 : e.key === "ArrowLeft" ? -1 : 0; if (s) { e.preventDefault(); setOn(Math.min(days.length - 1, Math.max(0, (on ?? (s > 0 ? -1 : days.length)) + s))) } }}>
        {[top, top / 2, 0].map((v) => <span key={v} className="etz-line" style={{ bottom: `${(v / top) * 100}%` }}><em>{short(v)}</em></span>)}
        <div className="etz-bars">{days.map((x, i) => <div key={x.day} data-on={on === i || undefined} onPointerEnter={() => setOn(i)}><i style={{ height: `${(x.total / top) * 100}%`, minHeight: x.total ? 2 : 0 }} /></div>)}</div>
        {d && <div className="etz-tip" style={{ left: `clamp(70px, ${((on! + 0.5) / days.length) * 100}%, calc(100% - 70px))` }}><b>{rupees(d.total)}</b><span>{name(d.day, true)}, {d.orders} order{d.orders === 1 ? "" : "s"}</span></div>}
      </div>
      <div className="etz-axis" aria-hidden="true">{marks.map((i) => <span key={i} style={{ left: `${((i + 0.5) / days.length) * 100}%` }}>{today && i === n - 1 ? "Today" : name(days[i].day)}</span>)}</div>
      <p className="sr-only" aria-live="polite">{d && `${name(d.day, true)}: ${rupees(d.total)}, ${d.orders} orders`}</p>
      <table className="sr-only"><caption>Sales over time</caption><tbody>{days.filter((x) => x.orders).map((x) => <tr key={x.day}><th scope="row">{name(x.day, true)}</th><td>{rupees(x.total)}</td><td>{x.orders} orders</td></tr>)}</tbody></table>
    </figure>
  )
}
