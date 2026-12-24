import { defineRouteConfig } from "@medusajs/admin-sdk"
import { Cash } from "@medusajs/icons"
import { Button, Checkbox, Container, Heading, Input, StatusBadge, Text, toast } from "@medusajs/ui"
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query"
import { useState } from "react"
import { Link } from "react-router-dom"
import { Empty, Wait } from "../../lib/empty"
import { Thumb } from "../../lib/fields"
import { digits, type Draft, fromPure, KARATS, type Rates, rupees, toDraft, toRates } from "../../lib/gold"
import { request, when } from "../../lib/request"

type P = { id: string; title: string; thumbnail: string | null; way: "keep" | "parts" | null; purity: string; weight: string; price: number | null; problem: string | null }
type Saved = { rates: Rates; at: string; show: boolean; history: { rates: Rates; at: string; changed: number }[] }
type Data = { type: string; saved: Saved | null; start: Partial<Rates> | null; ring: boolean; products: P[] }
type Preview = { options: number; items: { id: string; title: string; thumbnail: string | null; options: number; from: number | null; to: number | null; problem: string | null }[] }
const KEY = ["gold-rate"]

/** Today's rate, and what it does to the prices before anything is saved. */
const RateForm = ({ d }: { d: Data }) => {
  const client = useQueryClient(), start = toDraft(d.saved?.rates ?? d.start), [v, setV] = useState<Draft>(start), [show, setShow] = useState(d.saved?.show ?? true), [seen, setSeen] = useState<Preview | null>(null)
  const old = d.saved?.rates, ready = KARATS.every((k) => Number(v[k]) > 0), changed = !old || KARATS.some((k) => Number(v[k]) !== old[k]), jump = old && Number(v["24"]) > 0 ? Math.round((Number(v["24"]) / old["24"] - 1) * 100) : 0
  const set = (x: Draft) => { setV(x); setSeen(null) }
  const look = useMutation({ mutationFn: () => request<Preview>("/admin/gold/preview", { rates: toRates(v) }), onSuccess: setSeen, onError: (e) => { toast.error(e.message) } })
  const save = useMutation({
    mutationFn: () => request<{ changed: number }>("/admin/gold", { rates: toRates(v), show }),
    onSuccess: (r) => { setSeen(null); client.invalidateQueries({ queryKey: KEY }); client.invalidateQueries({ queryKey: ["products"] }); toast.success(r.changed ? "Rate saved and prices changed. The website updates within a minute." : "Rate saved.") }, onError: (e) => { toast.error(e.message) },
  })
  const moved = seen?.items.filter((x) => x.problem || x.from !== x.to) ?? []
  return (
    <Container className="p-0">
      <form onSubmit={(e) => { e.preventDefault(); if (ready && !look.isPending) look.mutate() }}>
        <div className="border-b px-6 py-4"><Heading level="h2">Today's rate</Heading><Text size="small" className="text-ui-fg-subtle">{d.saved ? `Last saved ${when(d.saved.at)}.` : "No rate saved yet."} In rupees for one gram, without GST.</Text></div>
        <div className="flex flex-col gap-4 px-6 py-5">
          <div className="grid grid-cols-2 gap-3 sm:grid-cols-5">{KARATS.map((k) => <label key={k} className="flex flex-col gap-1.5"><Text as="span" size="small" weight="plus">{k}K</Text><span className="etz-money">₹<input inputMode="decimal" autoComplete="off" maxLength={9} aria-label={`${k}K gold, rupees for one gram`} value={v[k]} onChange={(e) => { const x = digits(e.target.value); set(k === "24" ? fromPure(x) : { ...v, [k]: x }) }} /></span></label>)}</div>
          <Text size="small" className="text-ui-fg-subtle">Type the 24K rate and the others are filled in. You can change any of them.</Text>
          {Math.abs(jump) >= 10 && <Text size="small" role="alert" className="text-ui-fg-error">This is {Math.abs(jump)}% {jump > 0 ? "higher" : "lower"} than your last rate. Check that you typed the price of one gram, not ten.</Text>}
          <label className="flex items-start gap-3"><Checkbox className="mt-0.5" checked={show} onCheckedChange={(x) => setShow(x === true)} /><span><Text as="span" size="small" weight="plus" className="block">Show customers what the price is made of</Text><Text as="span" size="small" className="text-ui-fg-subtle block">Gold, making and GST, on the product page.</Text></span></label>
          <div className="flex flex-wrap gap-2">
            {!changed && show !== d.saved?.show ? <Button type="button" size="small" isLoading={save.isPending} onClick={() => save.mutate()}>Save</Button> : !seen && <Button type="submit" size="small" disabled={!ready || !changed} isLoading={look.isPending}>See new prices</Button>}
            {(changed || seen) && d.saved && <Button type="button" size="small" variant="secondary" onClick={() => set(start)}>Undo</Button>}
          </div>
        </div>
      </form>
      {seen && <div className="border-t">
        {moved.length ? <ul className="max-h-96 divide-y overflow-y-auto">{moved.map((x) => <li key={x.id} className="flex items-center gap-3 px-6 py-3"><Thumb src={x.thumbnail} /><div className="min-w-0 flex-1"><Text size="small" weight="plus" className="truncate">{x.title}</Text><Text size="small" className={x.problem ? "text-ui-fg-error" : "text-ui-fg-subtle"}>{x.problem ? `Keeps its price. ${x.problem}` : x.options > 1 ? `${x.options} options, lowest price shown` : "One option"}</Text></div>{!x.problem && <Text size="small" className="text-right tabular-nums"><s className="text-ui-fg-subtle block">{rupees(x.from)}</s><b>{rupees(x.to)}</b></Text>}</li>)}</ul>
          : <Text size="small" className="px-6 py-4">{seen.items.length ? "No price changes at this rate." : "No product follows the rate yet. Save it first, then choose products below."}</Text>}
        <div className="flex flex-wrap items-center gap-3 border-t px-6 py-4"><Button size="small" isLoading={save.isPending} onClick={() => save.mutate()}>{moved.some((x) => !x.problem) ? "Save rate and change prices" : "Save rate"}</Button><Text size="small" className="text-ui-fg-subtle">{d.ring ? "New rings in the ring builder use this rate too." : "Nothing changes until you save."}</Text></div>
      </div>}
    </Container>
  )
}

/** Which products follow the rate. Those that could but do not yet are one click away. */
const Products = ({ d }: { d: Data }) => {
  const client = useQueryClient(), [on, setOn] = useState(d.products.some((p) => p.way)), [q, setQ] = useState(""), [picked, setPicked] = useState<string[]>([])
  const has = (p: P) => !!p.way === on, list = d.products.filter((p) => has(p) && p.title.toLowerCase().includes(q.trim().toLowerCase())), can = on ? list : list.filter((p) => !p.problem), all = can.length > 0 && can.every((p) => picked.includes(p.id))
  const save = useMutation({
    mutationFn: async () => { for (let i = 0; i < picked.length; i += 25) await request("/admin/gold/products", { ids: picked.slice(i, i + 25), on: !on }) },
    onSuccess: () => { toast.success(on ? "These products keep their price from now on." : "Done. Their prices stay as they are until the rate changes.") }, onError: (e) => { toast.error(e.message) },
    onSettled: () => { setPicked([]); client.invalidateQueries({ queryKey: KEY }); client.invalidateQueries({ queryKey: ["products"] }) },
  })
  const tab = (x: boolean) => { setOn(x); setPicked([]) }
  return (
    <Container className="p-0">
      <div className="flex flex-wrap items-center justify-between gap-3 border-b px-6 py-4">
        <div><Heading level="h2">Products</Heading><Text size="small" className="text-ui-fg-subtle">When a product starts to follow the rate, its price stays the same. Later only the gold part goes up or down.</Text></div>
        <div className="flex flex-wrap gap-2" role="group" aria-label="Which products">{[true, false].map((x) => <Button key={String(x)} size="small" variant={on === x ? "primary" : "secondary"} aria-pressed={on === x} onClick={() => tab(x)}>{x ? "Following" : "Not following"} ({d.products.filter((p) => !!p.way === x).length})</Button>)}</div>
      </div>
      {!on && !d.saved ? <Empty icon={Cash} title="Save today's rate first" text="Then choose the products that follow it here." /> : <>
        <div className="flex flex-wrap items-center gap-3 border-b px-6 py-3"><label className="flex items-center gap-2"><Checkbox checked={all} disabled={!can.length} onCheckedChange={() => setPicked(all ? [] : can.map((p) => p.id))} /><Text as="span" size="small">All</Text></label><Input type="search" size="small" className="min-w-0 flex-1" placeholder="Search products" aria-label="Search products" value={q} onChange={(e) => setQ(e.target.value)} />
          <Button size="small" variant={on ? "secondary" : "primary"} disabled={!picked.length} isLoading={save.isPending} onClick={() => save.mutate()}>{on ? "Stop following" : "Follow the rate"}{picked.length ? ` (${picked.length})` : ""}</Button></div>
        {list.length ? <ul className="divide-y">{list.map((p) => <li key={p.id} className="flex items-center gap-3 px-6 py-3">
          <Checkbox aria-label={p.title} checked={picked.includes(p.id)} disabled={!on && !!p.problem} onCheckedChange={() => setPicked((l) => (l.includes(p.id) ? l.filter((x) => x !== p.id) : [...l, p.id]))} /><Thumb src={p.thumbnail} />
          <div className="min-w-0 flex-1"><Link to={`/products/${p.id}`} className="txt-compact-small-plus hover:underline">{p.title}</Link><Text size="small" className={p.problem ? "text-ui-fg-error" : "text-ui-fg-subtle"}>{p.problem ?? [p.purity, p.weight].filter(Boolean).join(", ")}</Text></div>
          {p.way === "parts" && <StatusBadge color="blue" className="max-sm:hidden">From making charges</StatusBadge>}<Text size="small" weight="plus" className="tabular-nums">{rupees(p.price)}</Text></li>)}</ul>
          : <Empty icon={Cash} title={q ? "No products match" : on ? "No product follows the rate yet" : "Every product follows the rate"} text={q ? "Try another name." : on ? "Choose them under Not following." : undefined} />}
      </>}
    </Container>
  )
}

const GoldRatePage = () => {
  const { data: d, error } = useQuery({ queryKey: KEY, queryFn: () => request<Data>("/admin/gold") })
  return (
    <div className="flex flex-col gap-3">
      <Container><Heading>Gold rate</Heading><Text size="small" className="text-ui-fg-subtle">Save today's rate once, and the price of every gold product changes with it.</Text></Container>
      {error ? <Container><Text>{error.message}</Text></Container> : !d ? <Container className="p-0"><Wait /></Container> : d.type !== "jewellery" ? <Container className="p-0"><Empty icon={Cash} title="For jewellery shops" text="Choose that your shop sells jewellery under Contact and offer to use this page." /></Container> : <>
        <RateForm key={d.saved?.at ?? "new"} d={d} /><Products d={d} />
        {!!d.saved?.history.length && <Container className="p-0"><div className="border-b px-6 py-4"><Heading level="h2">Earlier rates</Heading></div><div className="overflow-x-auto"><table className="etz-rates"><thead><tr><th>Saved</th>{KARATS.map((k) => <th key={k}>{k}K</th>)}<th>Prices changed</th></tr></thead><tbody>{d.saved.history.map((h) => <tr key={h.at}><td>{when(h.at)}</td>{KARATS.map((k) => <td key={k}>{rupees(h.rates[k])}</td>)}<td>{h.changed}</td></tr>)}</tbody></table></div></Container>}
      </>}
    </div>
  )
}
export const config = defineRouteConfig({ label: "Gold rate", icon: Cash, rank: 1.7 })
export default GoldRatePage
