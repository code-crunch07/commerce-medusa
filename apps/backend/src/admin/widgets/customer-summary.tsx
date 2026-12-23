import { shopName } from "../lib/brand"
import { defineWidgetConfig } from "@medusajs/admin-sdk"
import type { AdminCustomer, DetailWidgetProps } from "@medusajs/framework/types"
import { Photo } from "@medusajs/icons"
import { Container, Heading, Text } from "@medusajs/ui"
import { useQuery } from "@tanstack/react-query"
import { Link } from "react-router-dom"
import { ContactButtons, type Customer, day } from "../lib/customers"
import { Wait } from "../lib/empty"
import { rupees } from "../lib/quotes"
import { request } from "../lib/request"

/** On a customer: what they spent, what they buy and how to reach them. */
const CustomerSummary = ({ data: { id } }: DetailWidgetProps<AdminCustomer>) => {
  const { data, error } = useQuery({ queryKey: ["customers", "etzin-summary", id], queryFn: () => request<{ customer: Customer; bought: { id: string; title: string; thumbnail: string | null; quantity: number }[] }>(`/admin/shop-customers/${id}`) }), c = data?.customer
  if (error) return <Container className="etz-first etz-person"><Text>{error.message}</Text></Container>
  if (!data || !c) return <Container className="etz-first etz-person p-0"><Wait rows={2} /></Container>
  const facts = [["Orders", String(c.orders)], ["Spent", rupees(c.spent)], ["Average order", c.orders ? rupees(Math.round(c.spent / c.orders)) : "None yet"], ["Last order", c.last ? day(c.last) : "None yet"]]
  return (
    <Container className="etz-first etz-person divide-y p-0">
      <div className="flex flex-wrap items-center justify-between gap-3 px-6 py-5">
        <div className="min-w-0"><Heading level="h2" className="!text-lg">{c.name || "No name yet"}</Heading><Text size="small" className="text-ui-fg-subtle">{[c.company, c.city, `${c.account ? "Account made" : "First seen"} on ${day(c.since)}`].filter(Boolean).join(", ")}</Text>{c.gstin && <Text size="small" className="text-ui-fg-subtle">GSTIN {c.gstin}</Text>}</div>
        <ContactButtons phone={c.phone} email={c.email} name={c.name.split(" ")[0]} about="" subject={`Message from ${shopName()}`} />
      </div>
      <dl className="etz-facts">{facts.map(([k, v]) => <div key={k}><dt>{k}</dt><dd>{v}</dd></div>)}</dl>
      {c.tests > 0 && <Text size="small" className="text-ui-fg-subtle px-6 py-3">{c.tests} test order{c.tests === 1 ? "" : "s"} not counted.</Text>}
      {data.bought.length > 0 && <div><Text weight="plus" className="px-6 pb-1 pt-4">Bought most</Text>{data.bought.map((p) => <Link key={p.id} to={`/products/${p.id}`} className="etz-row etz-product">{p.thumbnail ? <img src={p.thumbnail} alt="" /> : <span className="etz-empty !mb-0"><Photo /></span>}<Text className="etz-who line-clamp-2">{p.title}</Text><Text size="small" className="text-ui-fg-subtle">{p.quantity} bought</Text></Link>)}</div>}
    </Container>
  )
}

export const config = defineWidgetConfig({ zone: "customer.details.before" })
export default CustomerSummary
