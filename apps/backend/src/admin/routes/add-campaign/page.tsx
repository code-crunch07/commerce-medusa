import { Button, Checkbox, Heading, Input, Text, toast } from "@medusajs/ui"
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query"
import { useState } from "react"
import { useNavigate } from "react-router-dom"
import { day } from "../../lib/customers"
import { Field, Part } from "../../lib/fields"
import { DateFields, type Offer, Pick } from "../../lib/offers"
import { rupees } from "../../lib/quotes"
import { request } from "../../lib/request"

const AddCampaignPage = () => {
  const [f, setF] = useState({ name: "", about: "", budget: "none" as "none" | "spend" | "usage", limit: "", starts: "", ends: "", codes: [] as string[] }), [tried, setTried] = useState(false), go = useNavigate(), client = useQueryClient()
  const set = (x: Partial<typeof f>) => setF((o) => ({ ...o, ...x })), limit = Number(f.limit), noLimit = f.budget !== "none" && !(limit > 0)
  const { data } = useQuery({ queryKey: ["offers", "free"], queryFn: () => request<{ offers: Offer[] }>("/admin/shop-offers?free=1") }), free = data?.offers ?? []
  const save = useMutation({
    mutationFn: () => request<{ id: string }>("/admin/shop-campaigns", { name: f.name, about: f.about, budget: f.budget, limit: f.budget === "none" ? null : limit, starts: f.starts, ends: f.ends, offer_ids: f.codes }),
    onSuccess: (r) => { for (const k of ["campaigns", "offers", "promotions"]) client.invalidateQueries({ queryKey: [k] }); toast.success(`${f.name.trim()} is saved`); go(`/campaigns/${r.id}`) }, onError: (e) => toast.error(e.message),
  })
  const submit = () => { setTried(true); if (!f.name.trim() || noLimit) { toast.error("Fill in the marked boxes first."); setTimeout(() => document.querySelector<HTMLElement>(".etz-add [aria-invalid=true]")?.focus()); return } save.mutate() }
  const codes = free.filter((o) => f.codes.includes(o.id))
  return (
    <form className="etz-add flex flex-col gap-4" onSubmit={(e) => { e.preventDefault(); submit() }}>
      <div className="flex flex-wrap items-end justify-between gap-3 px-1 pt-3"><div><Heading className="!text-[26px] !leading-8">Add campaign</Heading><Text className="text-ui-fg-subtle">Codes in a campaign start and stop together. Only the name is needed.</Text></div><Button type="submit" isLoading={save.isPending}>Save campaign</Button></div>
      <div className="grid grid-cols-1 items-start gap-4 xl:grid-cols-[minmax(0,1fr)_320px]">
        <div className="flex min-w-0 flex-col gap-4">
          <Part title="Name and dates">
            <Field id="c-name" label="Name" hint={tried && !f.name.trim() ? "Add a name." : "Only you see this."}><Input id="c-name" maxLength={80} placeholder="Diwali 2026" aria-invalid={tried && !f.name.trim()} value={f.name} onChange={(e) => set({ name: e.target.value })} /></Field>
            <Field id="c-about" label="Note (optional)"><Input id="c-about" maxLength={200} placeholder="Codes for the festival newsletter" value={f.about} onChange={(e) => set({ about: e.target.value })} /></Field>
            <DateFields starts={f.starts} ends={f.ends} onChange={set} />
          </Part>
          <Part title="Budget" text="The codes stop working when the budget is used up.">
            <Pick label="Kind of budget" value={f.budget} options={[["none", "No limit"], ["spend", "Total discount"], ["usage", "Number of uses"]]} onChange={(budget) => set({ budget, limit: "" })} />
            {f.budget !== "none" && <Field id="c-limit" label={f.budget === "spend" ? "Most discount to give, in rupees" : "Most times the codes can be used"} hint={tried && noLimit ? "Enter the limit." : "For all codes in the campaign together."}><Input id="c-limit" className="max-w-48" inputMode="decimal" autoComplete="off" maxLength={9} placeholder={f.budget === "spend" ? "10000" : "200"} aria-invalid={tried && noLimit} value={f.limit} onChange={(e) => set({ limit: e.target.value.replace(f.budget === "spend" ? /[^\d.]/g : /\D/g, "") })} /></Field>}
          </Part>
          <Part title="Codes" text="You can also add new codes after saving.">
            {!data ? <Text size="small" className="text-ui-fg-subtle">Loading</Text> : !free.length ? <Text size="small" className="text-ui-fg-subtle">Every code already has its own dates or a campaign. Save this campaign, then add new codes to it.</Text>
              : <ul className="etz-pickcodes">{free.map((o) => <li key={o.id}><label htmlFor={`c-${o.id}`}><Checkbox id={`c-${o.id}`} checked={f.codes.includes(o.id)} onCheckedChange={(x) => set({ codes: x ? [...f.codes, o.id] : f.codes.filter((i) => i !== o.id) })} /><b>{o.code}</b><span>{[o.gives, o.where].filter(Boolean).join(" ")}</span></label></li>)}</ul>}
            {codes.length > 0 && f.starts && <Text size="small" className="text-ui-fg-subtle">{codes.map((o) => o.code).join(", ")} will stop working until {day(f.starts)}.</Text>}
          </Part>
        </div>
        <section aria-label="Preview" className="etz-preview"><Text size="small" weight="plus" className="pb-2">In short</Text>
          <div className="etz-ticket"><Text weight="plus">{f.name.trim() || "Your campaign"}</Text><Text size="small" className="text-ui-fg-subtle">{[f.starts ? `From ${day(f.starts)}` : "Starts right away", f.ends ? `Until ${day(f.ends)}` : "No end date", f.budget === "none" || !limit ? "No budget limit" : f.budget === "spend" ? `Stops after ${rupees(limit)} of discount` : `Stops after ${limit.toLocaleString("en-IN")} uses`, codes.length ? `Codes: ${codes.map((o) => o.code).join(", ")}` : "No codes yet"].map((x) => <span key={x} className="block">{x}</span>)}</Text></div>
        </section>
      </div>
    </form>
  )
}

export default AddCampaignPage
