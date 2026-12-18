import { defineWidgetConfig } from "@medusajs/admin-sdk"
import type { AdminCustomer, DetailWidgetProps } from "@medusajs/framework/types"
import { Button, Container, Heading, Text } from "@medusajs/ui"
import { useQuery } from "@tanstack/react-query"
import { useState } from "react"
import { day } from "../lib/customers"
import { type Entry, PointsForm, reason, whole } from "../lib/points"
import { request } from "../lib/request"

/** On a customer with an account: their reward points and where they came from. */
const CustomerPoints = ({ data: { id, has_account } }: DetailWidgetProps<AdminCustomer>) => {
  const { data: d } = useQuery({ queryKey: ["points", id], queryFn: () => request<{ on: boolean; balance: number; coming: number; entries: Entry[] }>(`/admin/points/${id}`), enabled: has_account }), [edit, setEdit] = useState(false), [all, setAll] = useState(false)
  if (!d || (!d.on && !d.entries.length)) return null
  return (
    <Container className="etz-points divide-y p-0">
      <div className="flex flex-wrap items-center justify-between gap-3 px-6 py-4"><div><Heading level="h2">{whole(d.balance)} reward points</Heading><Text size="small" className="text-ui-fg-subtle">{[d.coming > 0 && `${whole(d.coming)} more on the way`, !d.on && "Points are switched off"].filter(Boolean).join(". ") || `Worth ₹${whole(Math.max(0, d.balance))}`}</Text></div><Button size="small" variant="secondary" aria-expanded={edit} onClick={() => setEdit(!edit)}>{edit ? "Close" : "Change points"}</Button></div>
      {edit && <PointsForm id={id} have={d.balance} />}
      {!d.entries.length ? <Text size="small" className="text-ui-fg-subtle px-6 py-5">No points yet.</Text> : d.entries.slice(0, all ? 50 : 5).map((e) => <div key={e.id} className="etz-row"><div className="etz-who"><Text size="small">{reason(e)}</Text><Text size="small" className="text-ui-fg-subtle">{day(e.created_at)}</Text></div><Text weight="plus" className="etz-sum">{e.points > 0 ? "+" : "−"}{whole(Math.abs(e.points))}</Text></div>)}
      {!all && d.entries.length > 5 && <div className="px-6 py-3"><Button size="small" variant="transparent" onClick={() => setAll(true)}>Show more</Button></div>}
    </Container>
  )
}
export const config = defineWidgetConfig({ zone: "customer.details.before" })
export default CustomerPoints
