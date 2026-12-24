import { defineWidgetConfig } from "@medusajs/admin-sdk"
import type { AdminProduct, DetailWidgetProps } from "@medusajs/framework/types"
import { Button, Container, Heading, StatusBadge, Text, toast } from "@medusajs/ui"
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query"
import { useState } from "react"
import { Link } from "react-router-dom"
import { useBrand } from "../lib/brand"
import { Wait } from "../lib/empty"
import { Field } from "../lib/fields"
import { digits, type Rates, rupees } from "../lib/gold"
import { request } from "../lib/request"

type Gold = { way: "keep" | "parts"; making_gram: number; making_percent: number; stones: number }
type Option = { id: string; title: string; price: number | null; weight: number | null; stones: number | null; karat: string | null; grams: number | null; parts: { gold: number; stones: number; making: number; other: number; gst: number } | null }
type Data = { type: string; gold: Gold | null; rates: Rates | null; options: Option[] }
const WAYS = [["off", "Does not follow the rate", "The price changes only when you change it."], ["keep", "Keep my price, move the gold part", "The price stays as it is now. When the rate changes, only its gold part goes up or down."], ["parts", "Work out the price for me", "Gold, plus making charges and stones, plus 3% GST."]] as const
const str = (n: number | null | undefined) => (n ? String(n) : ""), num = (s: string) => Number(s) || 0

const Money = ({ id, label, value, unit = "₹", onChange }: { id: string; label: string; value: string; unit?: string; onChange: (s: string) => void }) => <Field id={id} label={label}><span className="etz-money">{unit}<input id={id} inputMode="decimal" autoComplete="off" placeholder="0" value={value} onChange={(e) => onChange(digits(e.target.value))} /></span></Field>
const Form = ({ id, d }: { id: string; d: Data }) => {
  const client = useQueryClient(), first = { way: (d.gold?.way ?? "off") as "off" | Gold["way"], gram: str(d.gold?.making_gram), percent: str(d.gold?.making_percent), stones: str(d.gold?.stones), own: Object.fromEntries(d.options.map((o) => [o.id, { weight: str(o.weight), stones: o.stones === null ? "" : String(o.stones) }])) as Record<string, { weight: string; stones: string }> }
  const [v, setV] = useState(first), changed = JSON.stringify(v) !== JSON.stringify(first), many = d.options.length > 1, [open, setOpen] = useState(d.options.some((o) => o.weight || o.stones !== null)), shown = d.options.find((o) => o.parts)
  const save = useMutation({
    mutationFn: () => request(`/admin/shop-products/${id}/gold`, { gold: v.way === "off" ? null : { way: v.way, making_gram: num(v.gram), making_percent: num(v.percent), stones: num(v.stones) }, options: v.way === "off" ? [] : d.options.map((o) => ({ id: o.id, weight: num(v.own[o.id].weight) || null, stones: v.own[o.id].stones === "" ? null : num(v.own[o.id].stones) })) }),
    onSuccess: () => { client.invalidateQueries({ queryKey: ["products"] }); client.invalidateQueries({ queryKey: ["gold-rate"] }); toast.success("Saved. The website updates within a minute.") }, onError: (e) => { toast.error(e.message) },
  })
  const own = (o: string, x: Partial<{ weight: string; stones: string }>) => setV({ ...v, own: { ...v.own, [o]: { ...v.own[o], ...x } } })
  return (
    <form className="flex flex-col gap-5 px-6 py-5" onSubmit={(e) => { e.preventDefault(); if (changed && !save.isPending) save.mutate() }}>
      <fieldset className="flex flex-col gap-3"><legend className="sr-only">How the price follows the gold rate</legend>{WAYS.map(([k, t, about]) => <label key={k} className="flex cursor-pointer items-start gap-3"><input type="radio" name="gold-way" className="mt-1" checked={v.way === k} onChange={() => setV({ ...v, way: k })} /><span><Text as="span" size="small" weight="plus" className="block">{t}</Text><Text as="span" size="small" className="text-ui-fg-subtle block">{about}</Text></span></label>)}</fieldset>
      {v.way === "parts" && <div className="grid gap-4 sm:grid-cols-3"><Money id="g-gram" label="Making, for each gram" value={v.gram} onChange={(x) => setV({ ...v, gram: x })} /><Money id="g-percent" label="Making, percent of the gold" unit="%" value={v.percent} onChange={(x) => setV({ ...v, percent: x })} /><Money id="g-stones" label="Value of the stones" value={v.stones} onChange={(x) => setV({ ...v, stones: x })} /></div>}
      {v.way !== "off" && many && (open ? <div className="flex flex-col gap-3"><Text size="small" className="text-ui-fg-subtle">Fill in only the options that differ. The others use the weight under Jewellery details{v.way === "parts" ? " and the stones above" : ""}.</Text>
        <div className="flex max-h-80 flex-col gap-2 overflow-y-auto">{d.options.map((o) => <div key={o.id} className="flex flex-wrap items-center gap-3"><Text size="small" className="min-w-32 flex-1">{o.title}</Text><span className="etz-money w-28"><input inputMode="decimal" aria-label={`Weight of ${o.title} in grams`} placeholder="Weight" value={v.own[o.id].weight} onChange={(e) => own(o.id, { weight: digits(e.target.value) })} /><span className="pr-2">g</span></span>{v.way === "parts" && <span className="etz-money w-32">₹<input inputMode="decimal" aria-label={`Value of the stones of ${o.title}`} placeholder="Stones" value={v.own[o.id].stones} onChange={(e) => own(o.id, { stones: digits(e.target.value) })} /></span>}</div>)}</div></div>
        : <Button type="button" size="small" variant="secondary" className="self-start" onClick={() => setOpen(true)}>Set weights by size or option</Button>)}
      {d.gold && shown?.parts && !changed && <Text size="small" className="text-ui-fg-subtle">{many ? `${shown.title}: ` : ""}{shown.grams} g of {shown.karat}K gold {rupees(shown.parts.gold)}{([["stones", shown.parts.stones], ["making", shown.parts.making], ["stones and making", shown.parts.other], ["GST", shown.parts.gst]] as const).filter(([, n]) => n > 0).map(([t, n]) => `, ${t} ${rupees(n)}`).join("")}. Total {rupees(shown.price)}.</Text>}
      <Button className="self-start" type="submit" size="small" disabled={!changed} isLoading={save.isPending}>Save</Button>
    </form>
  )
}
/** On a product of a jewellery shop: whether its price follows the gold rate. */
const ProductGold = ({ data: p }: DetailWidgetProps<AdminProduct>) => {
  const { type } = useBrand(), { data: d, error } = useQuery({ queryKey: ["products", "gold", p.id], enabled: type === "jewellery", queryFn: () => request<Data>(`/admin/shop-products/${p.id}/gold`) })
  if (type !== "jewellery" || (d && d.type !== "jewellery")) return null
  return (
    <Container className="divide-y p-0">
      <div className="flex flex-wrap items-center justify-between gap-3 px-6 py-4"><div><Heading level="h2">Gold rate</Heading><Text size="small" className="text-ui-fg-subtle">Uses the purity and metal weight under Jewellery details.</Text></div>{d?.gold && <StatusBadge color="green">Follows the rate</StatusBadge>}</div>
      {error ? <Text className="px-6 py-5">{error.message}</Text> : !d ? <Wait rows={2} /> : !d.rates ? <div className="flex flex-wrap items-center justify-between gap-3 px-6 py-5"><Text size="small">Save today's rate first.</Text><Button size="small" variant="secondary" asChild><Link to="/gold-rate">Open Gold rate</Link></Button></div> : <Form key={JSON.stringify(d)} id={p.id} d={d} />}
    </Container>
  )
}
export const config = defineWidgetConfig({ zone: "product.details.before" })
export default ProductGold
