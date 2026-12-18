import { defineRouteConfig } from "@medusajs/admin-sdk"
import { ArrowDownTray, ChartBar, CheckCircleSolid, Tag } from "@medusajs/icons"
import { Button, Container, Heading, Input, StatusBadge, Text, toast } from "@medusajs/ui"
import { keepPreviousData, useMutation, useQuery } from "@tanstack/react-query"
import { type ReactNode, useState } from "react"
import { Link, useSearchParams } from "react-router-dom"
import { download } from "../../lib/csv"
import { Empty, Wait } from "../../lib/empty"
import { many, Shot } from "../../lib/groups"
import { rupees } from "../../lib/quotes"
import { request } from "../../lib/request"
import { SalesChart } from "../../lib/sales-chart"

type Sum = { taxable: number; cgst: number; sgst: number; igst: number; tax: number; total: number; qty: number }
type Report = {
  from: string; to: string; monthly: boolean; tests: number; canceled: number; sales: { total: number; orders: number; items: number; refunded: number; before: { total: number; orders: number } }; bars: { day: string; total: number; orders: number }[]
  products: { id: string; title: string; thumbnail: string | null; exists: boolean; qty: number; orders: number; total: number }[]; categories: { name: string; qty: number; total: number }[]; unsold: { id: string; title: string; thumbnail: string | null; category: string; price: number | null; stock: number | null }[]
  gst: { ready: boolean; void_invoices: number; total: Sum | null; rates: (Sum & { rate: number })[]; states: (Sum & { state: string; code: string })[]; hsn: (Sum & { hsn: string; rate: number })[]; orders: (Omit<Sum, "qty"> & { id: string; number: number; date: string; invoice: string; invoice_date: string; customer: string; gstin: string; state: string; code: string; order_total: number; refunded: number })[] }
}
type Reorder = { level: number; counted: number; daily: boolean; emails: boolean; to: string | null; items: { id: string; product_id: string; title: string; option: string; sku: string; thumbnail: string | null; left: number; sold: number }[] }
/* Dates are calendar days in India, whatever the clock of this computer says. */
const iso = (d: Date) => d.toISOString().slice(0, 10), today = () => iso(new Date(Date.now() + 5.5 * 3_600_000)), move = (d: string, n: number) => { const x = new Date(`${d}T00:00:00Z`); x.setUTCDate(x.getUTCDate() + n); return iso(x) }
const PERIODS: [string, string, () => [string, string]][] = [
  ["month", "This month", () => [`${today().slice(0, 7)}-01`, today()]],
  ["last", "Last month", () => { const end = move(`${today().slice(0, 7)}-01`, -1); return [`${end.slice(0, 7)}-01`, end] }],
  ["days30", "Last 30 days", () => [move(today(), -29), today()]],
  ["year", "This financial year", () => { const [y, m] = today().split("-").map(Number); return [`${m < 4 ? y - 1 : y}-04-01`, today()] }],
]
const nice = (d: string) => new Date(`${d}T00:00:00`).toLocaleDateString("en-IN", { day: "numeric", month: "short", year: "numeric" }), money = (n: number) => `₹${n.toLocaleString("en-IN", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`
const TABS = [["sales", "Sales"], ["products", "Best sellers"], ["unsold", "Not selling"], ["gst", "GST"], ["reorder", "To reorder"]] as const
type Tab = (typeof TABS)[number][0]
const PAGE = 25

/** A list that shows 25 rows first. */
const Rows = <T,>({ all, children }: { all: T[]; children: (x: T, i: number) => ReactNode }) => { const [n, setN] = useState(PAGE); return <>{all.slice(0, n).map(children)}{all.length > n && <div className="flex items-center justify-between gap-3 px-6 py-4"><Text size="small" className="text-ui-fg-subtle">Showing {n} of {all.length}</Text><Button size="small" variant="secondary" onClick={() => setN(n + 100)}>Show more</Button></div>}</> }
const Head = ({ title, text, onSave, label = "Download for Excel" }: { title: string; text?: ReactNode; onSave?: () => void; label?: string }) => <div className="flex flex-wrap items-center justify-between gap-3 border-b px-6 py-4"><div className="min-w-0"><Heading level="h2">{title}</Heading>{text && <Text size="small" className="text-ui-fg-subtle">{text}</Text>}</div>{onSave && <Button size="small" variant="secondary" onClick={onSave}><ArrowDownTray />{label}</Button>}</div>
const Table = ({ label, head, rows }: { label: string; head: string[]; rows: (string | number)[][] }) => <div className="overflow-x-auto"><table className="etz-table" aria-label={label}><thead><tr>{head.map((h) => <th key={h} scope="col">{h}</th>)}</tr></thead><tbody>{rows.map((r, i) => <tr key={i}>{r.map((x, j) => (j ? <td key={j}>{typeof x === "number" ? money(x) : x}</td> : <th key={j} scope="row">{x}</th>))}</tr>)}</tbody></table></div>
const Facts = ({ list }: { list: [string, string, string?][] }) => <dl className="etz-facts">{list.map(([k, v, more]) => <div key={k}><dt>{k}</dt><dd>{v}</dd>{more && <Text size="small" className="text-ui-fg-subtle">{more}</Text>}</div>)}</dl>
const compared = (now: number, before: number) => { if (!before) return "Nothing to compare with"; const p = Math.round(((now - before) / before) * 100); return p ? `${Math.abs(p)}% ${p > 0 ? "more" : "less"} than before` : "Same as before" }

const Sales = ({ r, name }: { r: Report; name: string }) => {
  const s = r.sales, avg = s.orders ? s.total / s.orders : 0, left = [r.tests && many(r.tests, "test order"), r.canceled && many(r.canceled, "cancelled order")].filter(Boolean).join(" and ")
  return <>
    <Container className="p-0">
      <Facts list={[["Sales", rupees(s.total), compared(s.total, s.before.total)], ["Orders", s.orders.toLocaleString("en-IN"), compared(s.orders, s.before.orders)], ["Average order", rupees(Math.round(avg)), many(s.items, "item") + " sold"], ["Refunded", rupees(s.refunded), "On these orders"]]} />
      <div className="border-t p-6 max-sm:p-4"><SalesChart days={r.bars} today={!r.monthly && r.to === today()} none="No sales in this period. Paid orders show here." /></div>
      <Text size="small" className="text-ui-fg-subtle border-t px-6 py-3">"Before" is the same number of days just before this period. Sales include GST and delivery, before refunds.{left && ` Not counted: ${left}.`}</Text>
    </Container>
    {s.orders > 0 && <Container className="p-0"><Head title="Sales by category" onSave={() => download(`etzin-categories-${name}.csv`, [["Category", "Items sold", "Sales with GST"], ...r.categories.map((c) => [c.name, c.qty, c.total])])} /><Table label="Sales by category" head={["Category", "Items sold", "Sales"]} rows={r.categories.map((c) => [c.name, String(c.qty), c.total])} /></Container>}
  </>
}
const Best = ({ r, name }: { r: Report; name: string }) => {
  const [by, setBy] = useState<"total" | "qty">("total"), list = [...r.products].sort((a, b) => b[by] - a[by] || b.total - a.total), top = Math.max(1, ...list.map((p) => p[by]))
  if (!list.length) return <Container className="p-0"><Empty icon={Tag} title="Nothing sold in this period" text="Choose a longer period above." /></Container>
  return (
    <Container className="p-0">
      <Head title={`${many(list.length, "product")} sold`} text="With GST, after discounts, without delivery." onSave={() => download(`etzin-products-sold-${name}.csv`, [["Product", "Items sold", "Orders", "Sales with GST"], ...list.map((p) => [p.title, p.qty, p.orders, p.total])])} />
      <div className="border-b px-6 py-3"><div className="etz-pick" role="group" aria-label="Sort by">{([["total", "By sales"], ["qty", "By items sold"]] as const).map(([k, l]) => <button key={k} type="button" aria-pressed={by === k} onClick={() => setBy(k)}>{l}</button>)}</div></div>
      <Rows all={list}>{(p, i) => <div key={p.id} className="etz-row"><span className="etz-no">{i + 1}</span><Shot src={p.thumbnail} /><div className="etz-who">{p.exists ? <Link to={`/products/${p.id}`} className="etz-name line-clamp-2">{p.title}</Link> : <Text weight="plus">{p.title}</Text>}<Text size="small" className="text-ui-fg-subtle">{p.qty} sold in {many(p.orders, "order")}</Text><i className="etz-share" aria-hidden="true"><b style={{ width: `${(p[by] / top) * 100}%` }} /></i></div><Text weight="plus" className="etz-sum">{rupees(p.total)}</Text></div>}</Rows>
    </Container>
  )
}
const Unsold = ({ r, name }: { r: Report; name: string }) => !r.unsold.length ? <Container className="p-0"><Empty icon={CheckCircleSolid} title="Every product sold" text="Nothing was left out in this period." /></Container> : (
  <Container className="p-0">
    <Head title={`${many(r.unsold.length, "product")} with no sales`} text="On your website, but nobody bought them in this period. The most stock comes first." onSave={() => download(`etzin-not-selling-${name}.csv`, [["Product", "Category", "Lowest price", "In stock"], ...r.unsold.map((p) => [p.title, p.category, p.price ?? "", p.stock ?? "Not counted"])])} />
    <Rows all={r.unsold}>{(p) => <div key={p.id} className="etz-row"><Shot src={p.thumbnail} /><div className="etz-who"><Link to={`/products/${p.id}`} className="etz-name line-clamp-2">{p.title}</Link><Text size="small" className="text-ui-fg-subtle">{p.category}</Text></div><div className="etz-sum"><Text weight="plus">{p.price === null ? "No price" : rupees(p.price)}</Text><Text size="small" className="text-ui-fg-subtle">{p.stock === null ? "Not counted" : p.stock ? `${p.stock} in stock` : "Sold out"}</Text></div></div>}</Rows>
  </Container>
)
const Gst = ({ r, name }: { r: Report; name: string }) => {
  const g = r.gst, t = g.total, taxes = (x: Omit<Sum, "qty">) => [x.taxable, x.cgst, x.sgst, x.igst, x.total], H = ["Taxable value", "CGST", "SGST", "IGST", "Total"], without = g.orders.filter((o) => !o.invoice).length, biz = g.orders.filter((o) => o.gstin).length
  if (!t) return <Container className="p-0"><Empty icon={ChartBar} title="No orders in this period" text="Choose another period above." /></Container>
  const orders = () => download(`etzin-gst-orders-${name}.csv`, [["Order date", "Order", "Invoice number", "Invoice date", "Customer", "Customer GSTIN", "State of supply", "State code", ...H, "Order total", "Refunded"], ...g.orders.map((o) => [o.date, o.number, o.invoice, o.invoice_date, o.customer, o.gstin, o.state, o.code, ...taxes(o), o.order_total, o.refunded]), ["Total", "", "", "", "", "", "", "", ...taxes(t), r.sales.total, r.sales.refunded]])
  return <>
    {!g.ready && <Container className="etz-check"><Text size="small" weight="plus">Add your GSTIN first</Text><Text size="small">Until then, tax on orders without an invoice counts as IGST, because we cannot tell which ones are in your own state. <Link to="/integrations?open=invoice" className="text-ui-fg-interactive">Set up GST invoices</Link></Text></Container>}
    <Container className="p-0">
      <Head title="GST on orders" text={`${many(g.orders.length, "order")}, ${biz || "none"} with a customer GSTIN.`} onSave={orders} label="Order list for your accountant" />
      <Facts list={[["Taxable value", money(t.taxable)], ["CGST", money(t.cgst)], ["SGST", money(t.sgst)], ["IGST", money(t.igst)]]} />
      <ul className="etz-notes border-t px-6 py-3">
        <li>Orders are listed by order date. {without ? `${without === 1 ? "1 order has" : `${without} orders have`} no invoice number yet. An invoice gets its number and date when it is first opened.` : "Every order has an invoice."}</li>
        {r.sales.refunded > 0 && <li>{money(r.sales.refunded)} was refunded on these orders. It is not taken off the GST here, so your accountant needs to add the credit notes.</li>}
        {g.void_invoices > 0 && <li>{many(g.void_invoices, "cancelled order")} already had an invoice. {g.void_invoices === 1 ? "It is" : "They are"} left out here, so tell your accountant about {g.void_invoices === 1 ? "it" : "them"}.</li>}
        <li>This is a help for filing, not a GST return. Let your accountant check it.</li>
      </ul>
    </Container>
    <Container className="p-0"><Head title="By GST rate" /><Table label="GST by rate" head={["Rate", ...H]} rows={g.rates.map((x) => [`${x.rate}%`, ...taxes(x)])} /></Container>
    <Container className="p-0"><Head title="By state" onSave={() => download(`etzin-gst-states-${name}.csv`, [["State of supply", "State code", ...H], ...g.states.map((x) => [x.state, x.code, ...taxes(x)])])} /><Table label="GST by state" head={["State", ...H]} rows={g.states.map((x) => [x.code ? `${x.state} (${x.code})` : x.state, ...taxes(x)])} /></Container>
    <Container className="p-0"><Head title="By HSN code" text={g.hsn.some((x) => !x.hsn) ? "Some products have no HSN code. Add a default one under Integrations, GST invoices." : undefined} onSave={() => download(`etzin-gst-hsn-${name}.csv`, [["HSN/SAC", "GST rate %", "Quantity", ...H], ...g.hsn.map((x) => [x.hsn, x.rate, x.qty, ...taxes(x)])])} /><Table label="GST by HSN code" head={["HSN/SAC", "Rate", "Quantity", ...H]} rows={g.hsn.map((x) => [x.hsn || "No code", `${x.rate}%`, String(x.qty), ...taxes(x)])} /></Container>
  </>
}
const ToReorder = () => {
  const { data: d, error } = useQuery({ queryKey: ["reorder"], queryFn: () => request<Reorder>("/admin/reports/reorder") })
  const send = useMutation({ mutationFn: () => request<{ to: string }>("/admin/reports/reorder", {}), onSuccess: (x) => toast.success(`Sent to ${x.to}`), onError: (e) => toast.error(e.message) })
  if (error) return <Container><Text>{error.message}</Text></Container>
  if (!d) return <Container className="p-0"><Wait /></Container>
  const lasts = (i: Reorder["items"][number]) => { if (!i.left || !i.sold) return ""; const n = Math.max(1, Math.round((i.left / i.sold) * 30)); return n > 90 ? "Lasts over 3 months" : `Lasts about ${many(n, "day")}` }
  return <>
    <Container className="flex flex-wrap items-center justify-between gap-3">
      <div className="min-w-0"><div className="flex flex-wrap items-center gap-2"><Text weight="plus">Daily low stock email</Text><StatusBadge color={!d.daily ? "grey" : d.emails ? "green" : "orange"}>{!d.daily ? "Off" : d.emails ? "On" : "Waits for Brevo"}</StatusBadge></div>
        <Text size="small" className="text-ui-fg-subtle">{!d.daily ? "Switch it on to get this list each morning." : d.emails ? `Goes to ${d.to} after 9 am, on days when something is low.` : "It starts by itself once you connect Brevo."}</Text></div>
      <div className="flex gap-2">{d.emails && d.items.length > 0 && <Button size="small" variant="secondary" isLoading={send.isPending} onClick={() => send.mutate()}>Send it now</Button>}<Button size="small" variant="secondary" asChild><Link to={`/integrations?open=${d.daily && !d.emails ? "brevo" : "low_stock"}`}>{d.daily && !d.emails ? "Connect Brevo" : "Change"}</Link></Button></div>
    </Container>
    <Container className="p-0">
      <Head title={d.items.length ? many(d.items.length, "option") + " to reorder" : "To reorder"} text={<>{d.level} or fewer left. {many(d.counted, "option")} on your website {d.counted === 1 ? "has" : "have"} counted stock, and only those are checked. <Link to="/inventory" className="text-ui-fg-interactive">Count more</Link> or <Link to="/integrations?open=low_stock" className="text-ui-fg-interactive">change the number</Link>.</>} onSave={d.items.length ? () => download(`etzin-reorder-${today()}.csv`, [["Product", "Option", "SKU", "Left", "Sold in 30 days"], ...d.items.map((i) => [i.title, i.option, i.sku, i.left, i.sold])]) : undefined} />
      {!d.items.length ? <Empty icon={CheckCircleSolid} title="Nothing is running low" text={d.counted ? "Options appear here when they reach that number." : "Count the stock of a product under Inventory to start."} /> : <Rows all={d.items}>{(i) => <div key={i.id} className="etz-row etz-product"><Shot src={i.thumbnail} /><div className="etz-who"><Link to={`/products/${i.product_id}`} className="etz-name line-clamp-2">{i.title}</Link><Text size="small" className="text-ui-fg-subtle">{[i.option, i.sku].filter(Boolean).join(", ")}</Text></div><div className="etz-state"><StatusBadge color={i.left ? "orange" : "red"}>{i.left ? `${i.left} left` : "Sold out"}</StatusBadge></div><div className="etz-sum !w-44"><Text size="small">{i.sold ? `${i.sold} sold in 30 days` : "None sold in 30 days"}</Text>{lasts(i) && <Text size="small" className="text-ui-fg-subtle">{lasts(i)}</Text>}</div></div>}</Rows>}
    </Container>
  </>
}

const ReportsPage = () => {
  const [url, setUrl] = useSearchParams(), tab = (TABS.find(([k]) => k === url.get("tab"))?.[0] ?? "sales") as Tab, own = url.get("period") === "own", p = PERIODS.find(([k]) => k === url.get("period")) ?? PERIODS[own ? 0 : 2], [from, to] = own ? [url.get("from") ?? "", url.get("to") ?? ""] : p[2]()
  const go = (x: Record<string, string>) => setUrl((u) => { const n = new URLSearchParams(u); for (const [k, v] of Object.entries(x)) { if (v) n.set(k, v); else n.delete(k) } return n }, { replace: true })
  const { data: r, error, isFetching } = useQuery({ queryKey: ["reports", from, to], queryFn: () => request<Report>(`/admin/reports?${new URLSearchParams({ from, to })}`), enabled: tab !== "reorder" && !!from && !!to, placeholderData: keepPreviousData, retry: false }), name = r ? `${r.from}-to-${r.to}` : ""
  return (
    <div className="flex flex-col gap-3">
      <Container className="p-0">
        <div className="flex flex-wrap items-center justify-between gap-3 px-6 py-4"><div><Heading>Reports</Heading><Text size="small" className="text-ui-fg-subtle">{tab === "reorder" ? "What you have now, with sales from the last 30 days." : r && !error ? (r.from === r.to ? nice(r.from) : `${nice(r.from)} to ${nice(r.to)}`) : from && to && !error ? "Adding up your orders…" : "Choose a period."}</Text></div>
          {tab !== "reorder" && <div className="etz-pick" role="group" aria-label="Period">{PERIODS.map(([k, l]) => <button key={k} type="button" aria-pressed={!own && p[0] === k} onClick={() => go({ period: k, from: "", to: "" })}>{l}</button>)}<button type="button" aria-pressed={own} onClick={() => go({ period: "own", from, to })}>Own dates</button></div>}</div>
        {own && tab !== "reorder" && <div className="etz-adding flex flex-wrap items-end gap-4 border-t px-6 py-4">{([["from", "First day", from], ["to", "Last day", to]] as const).map(([k, l, v]) => <label key={k} className="flex flex-col gap-1 text-sm font-medium">{l}<Input type="date" max={today()} value={v} onChange={(e) => go({ [k]: e.target.value })} /></label>)}</div>}
        <div className="etz-tabs etz-wrap border-t" role="group" aria-label="Report">{TABS.map(([k, l]) => <button key={k} type="button" aria-pressed={tab === k} onClick={() => go({ tab: k === "sales" ? "" : k })}>{l}</button>)}</div>
      </Container>
      {tab === "reorder" ? <ToReorder /> : error ? <Container><Text role="alert">{error.message}</Text></Container> : !r ? <Container className="p-0">{from && to ? <Wait rows={6} /> : <Text className="px-6 py-6">Choose a first and last day.</Text>}</Container> : <div key={name} className="flex flex-col gap-3" aria-busy={isFetching}>{tab === "sales" ? <Sales r={r} name={name} /> : tab === "products" ? <Best r={r} name={name} /> : tab === "unsold" ? <Unsold r={r} name={name} /> : <Gst r={r} name={name} />}</div>}
    </div>
  )
}
export const config = defineRouteConfig({ label: "Reports", icon: ChartBar, rank: 1.5 })
export default ReportsPage
