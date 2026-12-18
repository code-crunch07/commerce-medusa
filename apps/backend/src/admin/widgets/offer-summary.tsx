import { defineWidgetConfig } from "@medusajs/admin-sdk"
import type { AdminPromotion, DetailWidgetProps } from "@medusajs/framework/types"
import { Container, Copy, Heading, Text } from "@medusajs/ui"
import { useQuery } from "@tanstack/react-query"
import { Link } from "react-router-dom"
import { Wait } from "../lib/empty"
import { type Offer, line, OnOff, span, StateBadge } from "../lib/offers"
import { rupees } from "../lib/quotes"
import { request } from "../lib/request"

/** On a discount code: what it gives, and what it brought in. */
const OfferSummary = ({ data: { id } }: DetailWidgetProps<AdminPromotion>) => {
  const { data, error } = useQuery({ queryKey: ["offers", "one", id], queryFn: () => request<{ offer: Offer; results: { orders: number; sales: number; given: number; tests: number } }>(`/admin/shop-offers/${id}`) })
  if (error) return <Container className="etz-first"><Text>{error.message}</Text></Container>
  if (!data) return <Container className="etz-first p-0"><Wait rows={2} /></Container>
  const { offer: o, results: r } = data, facts = [["Orders", String(r.orders)], ["Sales with this code", rupees(r.sales)], ["Discount given", rupees(r.given)], ["Uses left", o.limit ? String(Math.max(0, o.limit - o.used)) : "No limit"]]
  return (
    <Container className="etz-first divide-y p-0">
      <div className="flex flex-wrap items-center justify-between gap-3 px-6 py-5">
        <div className="min-w-0"><div className="flex flex-wrap items-center gap-2"><Heading level="h2" className="!text-lg">{o.code}</Heading><Copy content={o.code} aria-label={`Copy ${o.code}`} /><StateBadge state={o.state} /></div><Text className="pt-1">{[o.gives, o.where].filter(Boolean).join(" ")}</Text><Text size="small" className="text-ui-fg-subtle">{line([o.min ? `On orders of ${rupees(o.min)} or more` : "On any order", span(o)])}</Text></div>
        <OnOff id={o.id} name={o.code} kind="offer" state={o.state} />
      </div>
      <dl className="etz-facts">{facts.map(([k, v]) => <div key={k}><dt>{k}</dt><dd>{v}</dd></div>)}</dl>
      <Text size="small" className="text-ui-fg-subtle px-6 py-3">{r.tests > 0 && `${r.tests} test order${r.tests === 1 ? "" : "s"} not counted. `}To show this code in the cart and on the Deals page, add it under <Link to="/store-details" className="text-ui-fg-interactive">Contact and offer</Link>.</Text>
    </Container>
  )
}

export const config = defineWidgetConfig({ zone: "promotion.details.before" })
export default OfferSummary
