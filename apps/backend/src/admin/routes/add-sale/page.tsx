import { Button, Heading, Input, Text, toast } from "@medusajs/ui"
import { keepPreviousData, useMutation, useQuery, useQueryClient } from "@tanstack/react-query"
import { useState } from "react"
import { Link, useNavigate } from "react-router-dom"
import { Wait } from "../../lib/empty"
import { Field, Part, Thumb } from "../../lib/fields"
import { COVER, CoverFields, DateFields, sent, uncovered } from "../../lib/offers"
import { rupees } from "../../lib/quotes"
import { request } from "../../lib/request"

type Preview = { products: number; options: number; skipped: number; clash: number; sample: { id: string; title: string; thumbnail: string | null; from: number; to: number }[] }
const AddSalePage = () => {
  const [f, setF] = useState({ title: "", percent: "", starts: "", ends: "" }), [cover, setCover] = useState(COVER), [tried, setTried] = useState(false), go = useNavigate(), client = useQueryClient()
  const set = (x: Partial<typeof f>) => setF((o) => ({ ...o, ...x })), percent = Number(f.percent), off = percent >= 1 && percent <= 95, body = { percent, ...sent(cover) }, can = off && !uncovered(cover)
  const { data, error } = useQuery({ queryKey: ["sales", "preview", body], queryFn: () => request<Preview>("/admin/shop-sales/preview", body), enabled: can, placeholderData: keepPreviousData, retry: false })
  const save = useMutation({
    mutationFn: () => request<{ id: string }>("/admin/shop-sales", { ...body, title: f.title, starts: f.starts, ends: f.ends }),
    onSuccess: (r) => { for (const k of ["sales", "price_lists", "products"]) client.invalidateQueries({ queryKey: [k] }); toast.success(`${f.title.trim()} is saved. The website updates within a minute.`); go(`/price-lists/${r.id}`) }, onError: (e) => toast.error(e.message),
  })
  const submit = () => { setTried(true); if (!f.title.trim() || !can) { toast.error("Fill in the marked boxes first."); setTimeout(() => document.querySelector<HTMLElement>(".etz-add [aria-invalid=true]")?.focus()); return } save.mutate() }
  return (
    <form className="etz-add flex flex-col gap-4" onSubmit={(e) => { e.preventDefault(); submit() }}>
      <div className="flex flex-wrap items-end justify-between gap-3 px-1 pt-3"><div><Heading className="!text-[26px] !leading-8">Start a sale</Heading><Text className="text-ui-fg-subtle">Prices go down by themselves and come back when the sale ends. No code is needed.</Text></div><Button type="submit" isLoading={save.isPending}>{f.starts ? "Plan sale" : "Start sale"}</Button></div>
      <div className="grid grid-cols-1 items-start gap-4 xl:grid-cols-[minmax(0,1fr)_320px]">
        <div className="flex min-w-0 flex-col gap-4">
          <Part title="Name and discount">
            <div className="grid gap-5 md:grid-cols-[minmax(0,1fr)_160px]"><Field id="s-title" label="Name" hint={tried && !f.title.trim() ? "Add a name." : "Only you see this."}><Input id="s-title" maxLength={80} placeholder="Diwali sale" aria-invalid={tried && !f.title.trim()} value={f.title} onChange={(e) => set({ title: e.target.value })} /></Field><Field id="s-cut" label="Percent off" hint={(tried || percent > 95) && !off ? "Use 1 to 95." : undefined}><Input id="s-cut" inputMode="numeric" autoComplete="off" maxLength={2} placeholder="20" aria-invalid={tried && !off} value={f.percent} onChange={(e) => set({ percent: e.target.value.replace(/\D/g, "") })} /></Field></div>
          </Part>
          <Part title="What is on sale"><CoverFields value={cover} onChange={setCover} tried={tried} /></Part>
          <Part title="Dates" text="Optional."><DateFields starts={f.starts} ends={f.ends} onChange={set} /></Part>
          <Text size="small" className="text-ui-fg-subtle px-1">Want a different price for each product, or prices for one customer group? <Link className="text-ui-fg-interactive" to="/price-lists/create">Use the full form</Link></Text>
        </div>
        <section aria-label="Preview" className="etz-preview"><Text size="small" weight="plus" className="pb-2">New prices</Text>
          <div className="etz-ticket">{!can ? <Text size="small" className="text-ui-fg-subtle">Enter the discount and what is on sale to see the new prices.</Text> : error ? <Text size="small">{error.message}</Text> : !data ? <Wait rows={2} /> : !data.options ? <Text size="small">None of these products has a price to lower.</Text> : <>
            <Text weight="plus">{data.products} product{data.products === 1 ? "" : "s"} on sale</Text>
            <ul className="w-full">{data.sample.map((p) => <li key={p.id}><Thumb src={p.thumbnail} /><span className="min-w-0 flex-1"><span className="line-clamp-1">{p.title}</span><b>{rupees(p.to)}</b> <s>{rupees(p.from)}</s></span></li>)}</ul>
            {data.products > data.sample.length && <Text size="small" className="text-ui-fg-subtle">and {data.products - data.sample.length} more</Text>}
            {data.skipped > 0 && <Text size="small" className="text-ui-fg-subtle">{data.skipped} option{data.skipped === 1 ? " has" : "s have"} no price to lower.</Text>}
            {data.clash > 0 && <Text size="small" weight="plus">{data.clash} of these {data.clash === 1 ? "is" : "are"} already in another sale. Customers pay the lower price.</Text>}
          </>}</div>
          <Text size="small" className="text-ui-fg-subtle pt-2">The sale prices are fixed when you save. Products added later, or prices changed later, are not updated.</Text>
        </section>
      </div>
    </form>
  )
}

export default AddSalePage
