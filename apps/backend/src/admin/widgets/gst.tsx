import { defineWidgetConfig } from "@medusajs/admin-sdk"
import { Button, Container, Heading, Input, Text, toast, usePrompt } from "@medusajs/ui"
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query"
import { useState } from "react"
import { Link } from "react-router-dom"
import { Wait } from "../lib/empty"
import { Field } from "../lib/fields"
import { request } from "../lib/request"
import { SimpleList } from "../lib/simple-list"

type Rate = { id: string; rate: number; name: string; is_default: boolean; tax_region_id: string }
const RateForm = ({ r }: { r: Rate }) => {
  const client = useQueryClient(), ask = usePrompt(), [v, setV] = useState(String(r.rate)), n = Number(v), bad = v === "" || !(n >= 0 && n <= 50)
  const save = useMutation({ mutationFn: () => request(`/admin/tax-rates/${r.id}`, { rate: n }), onSuccess: () => { for (const k of ["gst", "tax_rates", "tax_regions", "settings-overview"]) client.invalidateQueries({ queryKey: [k] }); toast.success(`GST is now ${n}%`) }, onError: (e) => toast.error(e.message) })
  const submit = async () => { if (!bad && n !== r.rate && (await ask({ title: `Change GST to ${n}%?`, description: "Your prices stay the same. The GST inside them changes on new orders and invoices.", confirmText: "Change GST", cancelText: "Cancel", variant: "confirmation" }))) save.mutate() }
  return <form className="px-6 py-5" onSubmit={(e) => { e.preventDefault(); submit() }}><Field id="g-rate" label="GST on products, in percent" hint={bad ? "Use 0 to 50." : "Included in the prices customers see."}><div className="flex gap-2"><Input id="g-rate" className="w-24" inputMode="decimal" autoComplete="off" maxLength={5} aria-invalid={bad} value={v} onChange={(e) => setV(e.target.value.replace(/[^\d.]/g, ""))} /><Button type="submit" disabled={bad || n === r.rate} isLoading={save.isPending}>Save</Button></div></Field></form>
}
/** The one tax rate an Indian shop needs, in place of Medusa's list of countries. */
const Gst = () => {
  const { data, error } = useQuery({ queryKey: ["gst"], queryFn: () => request<{ tax_rates: Rate[] }>("/admin/tax-rates?limit=100") }), main = (data?.tax_rates ?? []).filter((r) => r.is_default), more = (data?.tax_rates.length ?? 0) - main.length
  return (
    <SimpleList name="gst" link="All countries">{(toTable) => (
      <Container className="divide-y p-0">
        <div className="flex flex-wrap items-center justify-between gap-3 px-6 py-4"><Heading>GST</Heading>{toTable}</div>
        {error ? <Text className="px-6 py-8">{error.message}</Text> : !data ? <Wait rows={1} /> : main.length ? main.map((r) => <RateForm key={`${r.id}${r.rate}`} r={r} />) : <Text className="px-6 py-6">No GST rate yet. Open the full table to add one.</Text>}
        {main[0] && <Text size="small" className="text-ui-fg-subtle px-6 py-4">{more > 0 ? `${more} other rate${more === 1 ? "" : "s"} for some products. ` : "Some products with a different rate? "}<Link to={`/settings/tax-regions/${main[0].tax_region_id}`} className="text-ui-fg-interactive">{more > 0 ? "See all rates" : "Add a rate for them"}</Link></Text>}
        <Text size="small" className="text-ui-fg-subtle px-6 py-4">Your GSTIN and the name on invoices are under <Link to="/integrations" className="text-ui-fg-interactive">Integrations</Link>, GST invoices.</Text>
      </Container>
    )}</SimpleList>
  )
}

export const config = defineWidgetConfig({ zone: "tax.list.before" })
export default Gst
