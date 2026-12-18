import { XMarkMini } from "@medusajs/icons"
import { IconButton, Input, StatusBadge, Switch, Text, toast } from "@medusajs/ui"
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query"
import { day } from "./customers"
import { Field, type PickedProduct, ProductPicker, Thumb } from "./fields"
import { request } from "./request"

export type State = "live" | "scheduled" | "ended" | "used_up" | "off"
export type Offer = { id: string; campaign: { id: string; name: string } | null; code: string; automatic: boolean; gives: string; where: string; min: number | null; special: boolean; limit: number | null; used: number; starts: string | null; ends: string | null; state: State }
export type Campaign = { id: string; name: string; about: string; starts: string | null; ends: string | null; budget: { type: string; limit: number; used: number } | null; codes: Offer[]; state: State }
export type Sale = { id: string; title: string; sale: boolean; special: boolean; products: number; options: number; low: number; high: number; starts: string | null; ends: string | null; state: State }
const STATE: Record<State, [string, "green" | "blue" | "grey" | "orange"]> = { live: ["On", "green"], scheduled: ["Starts later", "blue"], ended: ["Ended", "grey"], used_up: ["Used up", "orange"], off: ["Off", "grey"] }
export const StateBadge = ({ state }: { state: State }) => <StatusBadge color={STATE[state][1]}>{STATE[state][0]}</StatusBadge>
/** "Until 31 Dec 2026", "From 1 Jan 2027" or "No end date". */
export const span = (x: { starts: string | null; ends: string | null; state: State }) => (x.state === "ended" ? `Ended on ${day(x.ends!)}` : x.state === "scheduled" ? `${day(x.starts!)}${x.ends ? ` to ${day(x.ends)}` : " onwards"}` : x.ends ? `Until ${day(x.ends)}` : "No end date")
/** Short facts in one line: only the first keeps its capital. */
export const line = (parts: (string | number | false | null | undefined)[]) => parts.filter(Boolean).map((x, i) => (i ? String(x).replace(/^[A-Z]/, (c) => c.toLowerCase()) : x)).join(", ")
export const cut = (s: Sale) => (!s.options ? "No products" : s.high <= 0 ? "Own prices" : s.low === s.high ? `${s.high}% off` : `Up to ${s.high}% off`)
/** Switches an offer or a price list on or off. */
export const OnOff = ({ id, name, kind, state }: { id: string; name: string; kind: "offer" | "sale"; state: State }) => {
  const client = useQueryClient(), on = state !== "off"
  const turn = useMutation({
    mutationFn: (next: boolean) => request(kind === "offer" ? `/admin/promotions/${id}` : `/admin/price-lists/${id}`, { status: next ? "active" : kind === "offer" ? "inactive" : "draft" }),
    onSuccess: (_, next) => { for (const k of ["offers", "campaigns", "sales", "promotions", "price_lists", "products"]) client.invalidateQueries({ queryKey: [k] }); toast.success(`${name} is ${next ? "on" : "off"}. The website updates within a minute.`) }, onError: (e) => toast.error(e.message),
  })
  return <Switch aria-label={`${name} on`} checked={on} disabled={turn.isPending} onCheckedChange={(x) => turn.mutate(x)} />
}

type Cat = { id: string; name: string; parent_category_id: string | null }
export const useCategories = () => useQuery({ queryKey: ["etzin-categories"], queryFn: () => request<{ product_categories: Cat[] }>("/admin/product-categories?limit=500&fields=id,name,parent_category_id") }).data?.product_categories ?? []
export const CategorySelect = ({ id, value, onChange, bad }: { id: string; value: string; onChange: (id: string) => void; bad?: boolean }) => {
  const all = useCategories()
  return <select id={id} className="etz-select" aria-invalid={bad} value={value} onChange={(e) => onChange(e.target.value)}><option value="">Choose a category</option>{all.filter((c) => !c.parent_category_id).map((m) => <optgroup key={m.id} label={m.name}><option value={m.id}>All of {m.name}</option>{all.filter((c) => c.parent_category_id === m.id).map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}</optgroup>)}</select>
}
export type Cover = { scope: "all" | "category" | "products"; category_id: string; products: PickedProduct[] }
export const COVER: Cover = { scope: "all", category_id: "", products: [] }
export const uncovered = (c: Cover) => (c.scope === "category" && !c.category_id ? "Choose a category." : c.scope === "products" && !c.products.length ? "Choose at least one product." : "")
export const sent = (c: Cover) => ({ scope: c.scope, category_id: c.scope === "category" ? c.category_id : null, product_ids: c.scope === "products" ? c.products.map((p) => p.id) : [] })
/** A row of buttons where one is chosen. */
export const Pick = <T extends string>({ label, value, options, onChange }: { label: string; value: T; options: [T, string][]; onChange: (v: T) => void }) => <div className="etz-pick" role="group" aria-label={label}>{options.map(([k, l]) => <button key={k} type="button" aria-pressed={value === k} onClick={() => onChange(k)}>{l}</button>)}</div>
export const CoverFields = ({ value: c, onChange, tried }: { value: Cover; onChange: (c: Cover) => void; tried: boolean }) => {
  const why = tried ? uncovered(c) : ""
  return <>
    <Pick label="What it covers" value={c.scope} options={[["all", "All products"], ["category", "One category"], ["products", "Chosen products"]]} onChange={(scope) => onChange({ ...c, scope })} />
    {c.scope === "category" && <Field id="o-cat" label="Category" hint={why || undefined}><CategorySelect id="o-cat" bad={!!why} value={c.category_id} onChange={(category_id) => onChange({ ...c, category_id })} /></Field>}
    {c.scope === "products" && <Field id="o-products" label="Products" hint={why || undefined}>
      {c.products.length > 0 && <ul className="divide-y border border-ui-border-base">{c.products.map((p) => <li key={p.id} className="flex items-center gap-3 p-2"><Thumb src={p.thumbnail} /><Text size="small" className="min-w-0 flex-1">{p.title}</Text><IconButton type="button" size="small" variant="transparent" aria-label={`Remove ${p.title}`} onClick={() => onChange({ ...c, products: c.products.filter((x) => x.id !== p.id) })}><XMarkMini /></IconButton></li>)}</ul>}
      {/* The key opens a fresh search after each choice. */}
      <ProductPicker key={c.products.length} id="o-products" value={null} onPick={(p) => !c.products.some((x) => x.id === p.id) && onChange({ ...c, products: [...c.products, p] })} />
    </Field>}
  </>
}
export const DateFields = ({ starts, ends, onChange }: { starts: string; ends: string; onChange: (x: { starts?: string; ends?: string }) => void }) => {
  const today = new Date(Date.now() + 5.5 * 3_600_000).toISOString().slice(0, 10), wrong = !!ends && ends < (starts > today ? starts : today)
  return <div className="grid gap-5 md:grid-cols-2"><Field id="o-from" label="First day" hint={starts ? undefined : "Empty: it starts right away."}><Input id="o-from" type="date" min={today} value={starts} onChange={(e) => onChange({ starts: e.target.value })} /></Field><Field id="o-to" label="Last day" hint={wrong ? "This day is too early." : ends ? "It runs until midnight on this day." : "Empty: it runs until you switch it off."}><Input id="o-to" type="date" min={starts || today} aria-invalid={wrong} value={ends} onChange={(e) => onChange({ ends: e.target.value })} /></Field></div>
}
