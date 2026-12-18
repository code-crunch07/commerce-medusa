import { defineWidgetConfig } from "@medusajs/admin-sdk"
import type { AdminCampaign, DetailWidgetProps } from "@medusajs/framework/types"
import { Plus } from "@medusajs/icons"
import { Button, Container, Heading, Text, toast, usePrompt } from "@medusajs/ui"
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query"
import { Link } from "react-router-dom"
import { Budget } from "../lib/budget"
import { Wait } from "../lib/empty"
import { type Campaign, OnOff, span, StateBadge } from "../lib/offers"
import { rupees } from "../lib/quotes"
import { request } from "../lib/request"

/** On a campaign: its dates, budget, codes and what they brought in. */
const CampaignSummary = ({ data: { id } }: DetailWidgetProps<AdminCampaign>) => {
  const client = useQueryClient(), ask = usePrompt(), { data, error } = useQuery({ queryKey: ["campaigns", "one", id], queryFn: () => request<{ campaign: Campaign | null; results: { orders: number; sales: number; given: number; tests: number } }>(`/admin/shop-campaigns/${id}`) })
  const end = useMutation({ mutationFn: () => request(`/admin/campaigns/${id}`, { ends_at: new Date().toISOString() }), onSuccess: () => { for (const k of ["campaigns", "offers", "promotions"]) client.invalidateQueries({ queryKey: [k] }); toast.success("The campaign has ended. Its codes no longer work.") }, onError: (e) => toast.error(e.message) })
  if (error) return <Container className="etz-first"><Text>{error.message}</Text></Container>
  if (!data) return <Container className="etz-first p-0"><Wait rows={2} /></Container>
  const { campaign: c, results: r } = data
  if (!c) return <Container className="etz-first"><Text size="small">These are the dates of one discount code. You can change them here.</Text></Container>
  const stop = async () => { if (await ask({ title: `End ${c.name} now?`, description: "All its codes stop working right away. You can set a later end date again.", confirmText: "End now", cancelText: "Keep it on" })) end.mutate() }
  return (
    <Container className="etz-first divide-y p-0">
      <div className="flex flex-wrap items-center justify-between gap-3 px-6 py-5">
        <div className="min-w-0"><div className="flex flex-wrap items-center gap-2"><Heading level="h2" className="!text-lg">{c.name}</Heading><StateBadge state={c.state} /></div><Text size="small" className="text-ui-fg-subtle">{span(c)}</Text>{c.about && <Text size="small" className="pt-1">{c.about}</Text>}</div>
        <div className="flex gap-2">{c.state === "live" && <Button size="small" variant="secondary" isLoading={end.isPending} onClick={stop}>End now</Button>}{c.state !== "ended" && <Button size="small" asChild><Link to={`/add-offer?campaign=${c.id}`}><Plus />Add code</Link></Button>}</div>
      </div>
      <dl className="etz-facts">{[["Orders", String(r.orders)], ["Sales", rupees(r.sales)], ["Discount given", rupees(r.given)]].map(([k, v]) => <div key={k}><dt>{k}</dt><dd>{v}</dd></div>)}<div><dt>Budget</dt><dd className="!text-sm !leading-6"><Budget of={c.budget} /></dd></div></dl>
      {c.codes.length ? c.codes.map((o) => <div key={o.id} className="etz-row etz-offer"><div className="etz-code"><Link to={`/promotions/${o.id}`}>{o.code}</Link></div><Text size="small" className="etz-who">{[o.gives, o.where].filter(Boolean).join(" ")}</Text><Text size="small" className="etz-used">Used {o.used} time{o.used === 1 ? "" : "s"}</Text><OnOff id={o.id} name={o.code} kind="offer" state={o.state} /></div>)
        : <Text size="small" className="text-ui-fg-subtle px-6 py-5">No codes yet. Add one to start giving discounts.</Text>}
      {r.tests > 0 && <Text size="small" className="text-ui-fg-subtle px-6 py-3">{r.tests} test order{r.tests === 1 ? "" : "s"} not counted.</Text>}
    </Container>
  )
}

export const config = defineWidgetConfig({ zone: "campaign.details.before" })
export default CampaignSummary
