import { defineWidgetConfig } from "@medusajs/admin-sdk"
import type { AdminProduct, DetailWidgetProps } from "@medusajs/framework/types"
import { Button, Container, Heading, Input, Text, toast } from "@medusajs/ui"
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query"
import { useState } from "react"
import { useBrand } from "../lib/brand"
import { Wait } from "../lib/empty"
import { Field } from "../lib/fields"
import { request } from "../lib/request"

type Details = Record<"metal" | "purity" | "weight" | "stone" | "stone_weight" | "certificate", string>
const FIELDS: [keyof Details, string, string, string?][] = [
  ["metal", "Metal", "Yellow gold", "Leave empty when customers choose the metal."], ["purity", "Purity", "18K", "Leave empty when customers choose the purity."], ["weight", "Metal weight", "3.2 g"],
  ["stone", "Stones", "Diamond, Ruby", "Put a comma between several."], ["stone_weight", "Stone weight", "0.50 ct"], ["certificate", "Hallmark or certificate", "BIS hallmark with HUID", "Only what you can show the customer."],
]
const Form = ({ id, start }: { id: string; start: Partial<Details> }) => {
  const client = useQueryClient(), [v, setV] = useState(start), changed = FIELDS.some(([k]) => (v[k] ?? "").trim() !== (start[k] ?? ""))
  const save = useMutation({ mutationFn: () => request(`/admin/shop-products/${id}/jewellery`, v), onSuccess: () => { client.invalidateQueries({ queryKey: ["products"] }); toast.success("Saved. The website updates within a minute.") }, onError: (e) => { toast.error(e.message) } })
  return (
    <form className="px-6 py-5" onSubmit={(e) => { e.preventDefault(); if (changed && !save.isPending) save.mutate() }}>
      <div className="grid gap-4 sm:grid-cols-2">{FIELDS.map(([k, label, eg, hint]) => <Field key={k} id={`j-${k}`} label={label} hint={hint}><Input id={`j-${k}`} maxLength={120} autoComplete="off" placeholder={`Such as ${eg}`} value={v[k] ?? ""} onChange={(e) => setV({ ...v, [k]: e.target.value })} /></Field>)}</div>
      <Button className="mt-5" type="submit" size="small" disabled={!changed} isLoading={save.isPending}>Save details</Button>
    </form>
  )
}
/** On a product of a jewellery shop: what it is made of. */
const ProductJewellery = ({ data: p }: DetailWidgetProps<AdminProduct>) => {
  const { type } = useBrand(), on = type === "jewellery", { data, error } = useQuery({ queryKey: ["products", "jewellery", p.id], enabled: on, queryFn: () => request<{ jewellery: Partial<Details> }>(`/admin/shop-products/${p.id}/jewellery`) })
  if (!on) return null
  return (
    <Container className="divide-y p-0">
      <div className="px-6 py-4"><Heading level="h2">Jewellery details</Heading><Text size="small" className="text-ui-fg-subtle">Shown on the product page and used for the filters. For occasions such as Wedding or Gifts, add tags under Organize.</Text></div>
      {error ? <Text className="px-6 py-5">{error.message}</Text> : !data ? <Wait rows={2} /> : <Form key={JSON.stringify(data.jewellery)} id={p.id} start={data.jewellery} />}
    </Container>
  )
}
export const config = defineWidgetConfig({ zone: "product.details.before" })
export default ProductJewellery
