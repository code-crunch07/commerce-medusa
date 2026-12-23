import { defineWidgetConfig } from "@medusajs/admin-sdk"
import type { AdminProduct, DetailWidgetProps } from "@medusajs/framework/types"
import { Button, Container, Heading, Input, Text, Textarea, toast } from "@medusajs/ui"
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query"
import { useState } from "react"
import { useBrand } from "../lib/brand"
import { Wait } from "../lib/empty"
import { Field } from "../lib/fields"
import { request } from "../lib/request"

type Details = Record<string, string>
/** Name, label, example and hint of each box, by what the shop sells. */
const FORMS: Record<string, { title: string; tags: string; fields: [string, string, string, string?][] }> = {
  jewellery: { title: "Jewellery details", tags: "Wedding or Gifts", fields: [
    ["metal", "Metal", "Yellow gold", "Leave empty when customers choose the metal."], ["purity", "Purity", "18K", "Leave empty when customers choose the purity."], ["weight", "Metal weight", "3.2 g"],
    ["stone", "Stones", "Diamond, Ruby", "Put a comma between several."], ["stone_weight", "Stone weight", "0.50 ct"], ["certificate", "Hallmark or certificate", "BIS hallmark with HUID", "Only what you can show the customer."],
  ] },
  fashion: { title: "Clothing details", tags: "Festive or Office", fields: [
    ["fabric", "Fabric", "Cotton", "One or two words work best as a filter. Put a comma between several."], ["fit", "Fit", "Regular"], ["pattern", "Pattern", "Block print"], ["sleeves", "Sleeves", "Three-quarter"],
    ["length", "Length", "Knee length"], ["care", "Care", "Machine wash cold"], ["origin", "Country of origin", "India"],
  ] },
}
const Form = ({ id, type, start }: { id: string; type: string; start: Details }) => {
  const client = useQueryClient(), { fields } = FORMS[type], keys = [...fields.map((f) => f[0]), ...(type === "fashion" ? ["size_chart"] : [])], [v, setV] = useState(start), changed = keys.some((k) => (v[k] ?? "").trim() !== (start[k] ?? ""))
  const save = useMutation({ mutationFn: () => request(`/admin/shop-products/${id}/details`, v), onSuccess: () => { client.invalidateQueries({ queryKey: ["products"] }); toast.success("Saved. The website updates within a minute.") }, onError: (e) => { toast.error(e.message) } })
  return (
    <form className="px-6 py-5" onSubmit={(e) => { e.preventDefault(); if (changed && !save.isPending) save.mutate() }}>
      <div className="grid gap-4 sm:grid-cols-2">{fields.map(([k, label, eg, hint]) => <Field key={k} id={`d-${k}`} label={label} hint={hint}><Input id={`d-${k}`} maxLength={120} autoComplete="off" placeholder={`Such as ${eg}`} value={v[k] ?? ""} onChange={(e) => setV({ ...v, [k]: e.target.value })} /></Field>)}</div>
      {type === "fashion" && <div className="mt-4"><Field id="d-size_chart" label="Size chart" hint="Headings on the first line, then one line for each size, with commas between the columns. Leave empty to show the general size guide."><Textarea id="d-size_chart" rows={5} maxLength={1500} placeholder={"Size, Chest (inches), Length (inches)\nS, 40, 28\nM, 42, 29"} value={v.size_chart ?? ""} onChange={(e) => setV({ ...v, size_chart: e.target.value })} /></Field></div>}
      <Button className="mt-5" type="submit" size="small" disabled={!changed} isLoading={save.isPending}>Save details</Button>
    </form>
  )
}
/** On a product of a jewellery or clothes shop: what it is made of. */
const ProductDetails = ({ data: p }: DetailWidgetProps<AdminProduct>) => {
  const { type = "" } = useBrand(), form = FORMS[type], { data, error } = useQuery({ queryKey: ["products", "details", p.id], enabled: !!form, queryFn: () => request<{ type: string; details: Details }>(`/admin/shop-products/${p.id}/details`) })
  if (!form) return null
  return (
    <Container className="divide-y p-0">
      <div className="px-6 py-4"><Heading level="h2">{form.title}</Heading><Text size="small" className="text-ui-fg-subtle">Shown on the product page and used for the filters. For occasions such as {form.tags}, add tags under Organize.</Text></div>
      {error ? <Text className="px-6 py-5">{error.message}</Text> : !data || !FORMS[data.type] ? <Wait rows={2} /> : <Form key={JSON.stringify(data.details)} id={p.id} type={data.type} start={data.details} />}
    </Container>
  )
}
export const config = defineWidgetConfig({ zone: "product.details.before" })
export default ProductDetails
