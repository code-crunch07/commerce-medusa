import { Button, Heading, Input, Text, toast } from "@medusajs/ui"
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query"
import { useState } from "react"
import { Link, useNavigate, useSearchParams } from "react-router-dom"
import { day } from "../../lib/customers"
import { Field, Part } from "../../lib/fields"
import { type Campaign, COVER, CoverFields, DateFields, Pick, sent, span, uncovered, useCategories } from "../../lib/offers"
import { rupees } from "../../lib/quotes"
import { request } from "../../lib/request"

const LETTERS = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789"
const AddOfferPage = () => {
  const [f, setF] = useState({ code: "", kind: "percent" as "percent" | "rupees", value: "", min: "", limit: "", starts: "", ends: "" }), [cover, setCover] = useState(COVER), [tried, setTried] = useState(false), go = useNavigate(), client = useQueryClient(), cats = useCategories()
  const [url, setUrl] = useSearchParams(), cid = url.get("campaign"), { data: part } = useQuery({ queryKey: ["campaigns", "one", cid], queryFn: () => request<{ campaign: Campaign | null }>(`/admin/shop-campaigns/${cid}`), enabled: !!cid, retry: false }), campaign = cid ? part?.campaign : null
  const set = (x: Partial<typeof f>) => setF((o) => ({ ...o, ...x })), value = Number(f.value), why = { code: !/^[A-Z0-9][A-Z0-9_-]{2,29}$/.test(f.code) ? "Use 3 to 30 letters and numbers, without spaces." : "", value: !(value > 0) ? "Add the discount." : f.kind === "percent" && value > 95 ? "Keep it to 95% or less." : "" }
  const save = useMutation({
    mutationFn: () => request<{ id: string }>("/admin/shop-offers", { code: f.code, kind: f.kind, value, min: f.min ? Number(f.min) : null, limit: f.limit ? Number(f.limit) : null, campaign_id: campaign?.id ?? null, starts: campaign ? "" : f.starts, ends: campaign ? "" : f.ends, ...sent(cover) }),
    onSuccess: (r) => { for (const k of ["offers", "campaigns", "promotions"]) client.invalidateQueries({ queryKey: [k] }); toast.success(`${f.code} is saved`); go(`/promotions/${r.id}`) }, onError: (e) => toast.error(e.message),
  })
  const submit = () => { setTried(true); if (why.code || why.value || uncovered(cover)) { toast.error("Fill in the marked boxes first."); setTimeout(() => document.querySelector<HTMLElement>(".etz-add [aria-invalid=true]")?.focus()); return } save.mutate() }
  const gives = value > 0 ? `${f.kind === "percent" ? `${value}%` : rupees(value)} off` : "Your discount", where = cover.scope === "all" ? "everything" : cover.scope === "category" ? cats.find((c) => c.id === cover.category_id)?.name ?? "one category" : cover.products.length === 1 ? cover.products[0].title : `${cover.products.length} products`
  return (
    <form className="etz-add flex flex-col gap-4" onSubmit={(e) => { e.preventDefault(); submit() }}>
      <div className="flex flex-wrap items-end justify-between gap-3 px-1 pt-3"><div><Heading className="!text-[26px] !leading-8">Add discount code</Heading><Text className="text-ui-fg-subtle">Customers type the code in the cart. Only the code and the discount are needed.</Text></div><Button type="submit" isLoading={save.isPending}>Save code</Button></div>
      <div className="grid grid-cols-1 items-start gap-4 xl:grid-cols-[minmax(0,1fr)_320px]">
        <div className="flex min-w-0 flex-col gap-4">
          <Part title="Code and discount">
            <Field id="o-code" label="Code" hint={(tried && why.code) || "Short codes are easier to type, such as DIWALI15."}><div className="flex gap-2"><div className="min-w-0 flex-1"><Input id="o-code" autoComplete="off" spellCheck={false} maxLength={30} placeholder="DIWALI15" aria-invalid={tried && !!why.code} value={f.code} onChange={(e) => set({ code: e.target.value.toUpperCase().replace(/[^A-Z0-9_-]/g, "") })} /></div><Button type="button" variant="secondary" onClick={() => set({ code: Array.from(crypto.getRandomValues(new Uint8Array(8)), (n) => LETTERS[n % LETTERS.length]).join("") })}>Make one up</Button></div></Field>
            <Field id="o-value" label="Discount" hint={(tried && why.value) || undefined}><div className="flex flex-wrap gap-2"><Pick label="Kind of discount" value={f.kind} options={[["percent", "Percent"], ["rupees", "Rupees"]]} onChange={(kind) => set({ kind })} /><div className="w-32"><Input id="o-value" inputMode="decimal" autoComplete="off" maxLength={8} placeholder={f.kind === "percent" ? "15" : "100"} aria-invalid={tried && !!why.value} value={f.value} onChange={(e) => set({ value: e.target.value.replace(/[^\d.]/g, "") })} /></div></div></Field>
          </Part>
          <Part title="What it covers"><CoverFields value={cover} onChange={setCover} tried={tried} /></Part>
          <Part title="Limits and dates" text="All optional.">
            <div className="grid gap-5 md:grid-cols-2"><Field id="o-min" label="Smallest order in rupees" hint="The total of the items, before this discount."><Input id="o-min" inputMode="decimal" autoComplete="off" maxLength={8} placeholder="No minimum" value={f.min} onChange={(e) => set({ min: e.target.value.replace(/[^\d.]/g, "") })} /></Field><Field id="o-limit" label="Times it can be used" hint="In total, by all customers together."><Input id="o-limit" inputMode="numeric" autoComplete="off" maxLength={7} placeholder="No limit" value={f.limit} onChange={(e) => set({ limit: e.target.value.replace(/\D/g, "") })} /></Field></div>
            {campaign ? <div className="etz-check"><Text weight="plus">Part of {campaign.name}</Text><Text size="small" className="text-ui-fg-subtle">This code follows the dates and budget of the campaign. {span(campaign)}.</Text><button type="button" className="text-ui-fg-interactive text-sm" onClick={() => setUrl({})}>Use its own dates</button></div> : <DateFields starts={f.starts} ends={f.ends} onChange={set} />}
          </Part>
          <Text size="small" className="text-ui-fg-subtle px-1">Need free delivery, buy and get, or a discount without a code? <Link className="text-ui-fg-interactive" to="/promotions/create">Use the full form</Link></Text>
        </div>
        <section aria-label="Preview" className="etz-preview"><Text size="small" weight="plus" className="pb-2">In short</Text>
          <div className="etz-ticket"><b>{f.code || "CODE"}</b><Text weight="plus">{gives} {where}</Text><Text size="small" className="text-ui-fg-subtle">{[Number(f.min) > 0 ? `On orders of ${rupees(Number(f.min))} or more` : "On any order", f.limit && `First ${Number(f.limit).toLocaleString("en-IN")} orders`, ...(campaign ? [`Part of ${campaign.name}`, span(campaign)] : [f.starts && `From ${day(f.starts)}`, f.ends ? `Until ${day(f.ends)}` : "No end date"])].filter(Boolean).map((x) => <span key={x as string} className="block">{x}</span>)}</Text></div>
        </section>
      </div>
    </form>
  )
}

export default AddOfferPage
