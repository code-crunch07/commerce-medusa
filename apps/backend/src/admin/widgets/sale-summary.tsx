import { defineWidgetConfig } from "@medusajs/admin-sdk"
import type { AdminPriceList, DetailWidgetProps } from "@medusajs/framework/types"
import { Container, Heading, Text } from "@medusajs/ui"
import { useQuery } from "@tanstack/react-query"
import { day } from "../lib/customers"
import { Wait } from "../lib/empty"
import { cut, OnOff, type Sale, StateBadge } from "../lib/offers"
import { request } from "../lib/request"

/** On a price list: what it lowers, when it runs, and the switch. */
const SaleSummary = ({ data: { id } }: DetailWidgetProps<AdminPriceList>) => {
  const { data, error } = useQuery({ queryKey: ["sales", "one", id], queryFn: () => request<{ sale: Sale }>(`/admin/shop-sales/${id}`) }), s = data?.sale
  if (error) return <Container className="etz-first"><Text>{error.message}</Text></Container>
  if (!s) return <Container className="etz-first p-0"><Wait rows={2} /></Container>
  const facts = [["Discount", cut(s)], ["Products", String(s.products)], ["First day", s.starts ? day(s.starts) : "Right away"], ["Last day", s.ends ? day(s.ends) : "Not set"]]
  return (
    <Container className="etz-first divide-y p-0">
      <div className="flex flex-wrap items-center justify-between gap-3 px-6 py-5">
        <div className="min-w-0"><div className="flex flex-wrap items-center gap-2"><Heading level="h2" className="!text-lg">{s.title}</Heading><StateBadge state={s.state} /></div><Text size="small" className="text-ui-fg-subtle">{s.state === "live" ? "Customers see these prices now." : s.state === "scheduled" ? "The prices change by themselves on the first day." : "Customers see your normal prices."}{s.special && " Only some customers get them."}</Text></div>
        <OnOff id={s.id} name={s.title} kind="sale" state={s.state} />
      </div>
      <dl className="etz-facts">{facts.map(([k, v]) => <div key={k}><dt>{k}</dt><dd>{v}</dd></div>)}</dl>
    </Container>
  )
}

export const config = defineWidgetConfig({ zone: "price_list.details.before" })
export default SaleSummary
