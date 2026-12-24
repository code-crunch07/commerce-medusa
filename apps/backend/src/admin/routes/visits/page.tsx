import { defineRouteConfig } from "@medusajs/admin-sdk"
import { Calendar } from "@medusajs/icons"
import { Button, Container, StatusBadge, Text, toast, usePrompt } from "@medusajs/ui"
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query"
import { useEffect } from "react"
import { Link } from "react-router-dom"
import { ContactButtons } from "../../lib/customers"
import { Empty } from "../../lib/empty"
import { List } from "../../lib/list"
import { COUNTS } from "../../lib/overview"
import { request } from "../../lib/request"

type Status = "booked" | "done" | "missed" | "cancelled"
type Visit = { id: string; status: Status; kind: "store" | "video"; starts_at: string; minutes: number; name: string; phone: string; email: string | null; product_title: string | null; note: string | null; cancelled_by: string | null; fresh: boolean }
type Rules = { kinds: string[]; minutes: number; each: number; notice: number; days: number }
const LOOK: Record<Status, { label: string; color: "blue" | "green" | "orange" | "grey" }> = { booked: { label: "Booked", color: "blue" }, done: { label: "Came", color: "green" }, missed: { label: "Did not come", color: "orange" }, cancelled: { label: "Cancelled", color: "grey" } }
const at = (d: string, o: Intl.DateTimeFormatOptions) => new Date(d).toLocaleString("en-IN", { timeZone: "Asia/Kolkata", ...o })

const VisitsPage = () => {
  const client = useQueryClient(), ask = usePrompt(), { data: d } = useQuery({ queryKey: ["visits", "rules"], queryFn: () => request<{ rules: Rules | null }>("/admin/visits?limit=1&status=cancelled") }), r = d?.rules
  // Opening the list marks new bookings as seen.
  useEffect(() => { const t = setTimeout(() => client.invalidateQueries({ queryKey: COUNTS }), 1500); return () => clearTimeout(t) }, [client])
  const save = useMutation({
    mutationFn: (x: { id: string; status: Status }) => request<{ emailed: boolean }>(`/admin/visits/${x.id}`, { status: x.status }),
    onSuccess: ({ emailed }, { status }) => { client.invalidateQueries({ queryKey: ["visits"] }); client.invalidateQueries({ queryKey: COUNTS }); toast.success(status === "cancelled" ? (emailed ? "Booking cancelled. The customer has an email." : "Booking cancelled. Now tell the customer.") : "Saved") }, onError: (e) => toast.error(e.message),
  })
  const cancel = async (v: Visit) => { if (await ask({ title: "Cancel this booking?", description: `${v.name}, ${at(v.starts_at, { weekday: "long", day: "numeric", month: "long", hour: "numeric", minute: "2-digit" })}. The time becomes free for someone else.`, confirmText: "Cancel booking", cancelText: "Keep it" })) save.mutate({ id: v.id, status: "cancelled" }) }
  return (
    <div className="flex flex-col gap-3">
      {d && <Container className="p-0"><div className="flex flex-wrap items-center justify-between gap-3 px-6 py-4">
        <div className="min-w-0"><div className="flex flex-wrap items-center gap-2"><Text weight="plus">Visits and video calls</Text><StatusBadge color={r ? "green" : "grey"}>{r ? "On" : "Off"}</StatusBadge></div>
          <Text size="small" className="text-ui-fg-subtle">{r ? `${r.minutes} minutes each, ${r.each === 1 ? "one customer" : `up to ${r.each} customers`} at a time, inside your opening hours.` : "Customers choose a day and a time on your website. Set it up, then switch it on."}</Text></div>
        <div className="flex gap-2">{r && <Button size="small" variant="secondary" asChild><Link to="/store-details">Opening hours</Link></Button>}<Button size="small" variant={r ? "secondary" : "primary"} asChild><Link to="/integrations?open=visits">{r ? "Change" : "Set up bookings"}</Link></Button></div>
      </div></Container>}
      <List<Visit> title="Visits" about="Times are Indian time." path="/admin/visits" name="visits" search="Name, mobile or product" states={[["next", "Coming up"], ["past", "Past"], ["cancelled", "Cancelled"]]}
        empty={(f) => <Empty icon={Calendar} title={f ? "No visits match" : "No visits here"} text={f ? "Try another word, or open All." : "Bookings from your website appear here."} />}>
        {(v) => {
          const past = +new Date(v.starts_at) < Date.now()
          return <div key={v.id} className="flex flex-wrap items-start gap-x-6 gap-y-3 px-6 py-4">
            <div className="w-36 shrink-0"><Text weight="plus">{at(v.starts_at, { hour: "numeric", minute: "2-digit" })}</Text><Text size="small" className="text-ui-fg-subtle">{at(v.starts_at, { weekday: "short", day: "numeric", month: "short" })}</Text></div>
            <div className="min-w-0 flex-1 basis-60"><div className="flex flex-wrap items-center gap-2"><Text weight="plus">{v.name}</Text>{v.fresh && v.status === "booked" && <StatusBadge color="orange">New</StatusBadge>}</div>
              <Text size="small" className="text-ui-fg-subtle">{v.kind === "store" ? "Store visit" : "Video call"}, {v.minutes} minutes</Text>
              {v.product_title && <Text size="small">Wants to see: {v.product_title}</Text>}{v.note && <Text size="small" className="whitespace-pre-line break-words">{v.note}</Text>}</div>
            <div className="flex flex-col items-start gap-2 sm:items-end">
              {v.status !== "booked" && <StatusBadge color={LOOK[v.status].color}>{v.status === "cancelled" ? `Cancelled by ${v.cancelled_by === "shop" ? "you" : "the customer"}` : LOOK[v.status].label}</StatusBadge>}
              {v.status !== "cancelled" && <ContactButtons phone={v.phone} email={v.email} name={v.name.split(" ")[0]} about={`, about your ${v.kind === "store" ? "visit" : "video call"} on ${at(v.starts_at, { weekday: "long", hour: "numeric", minute: "2-digit" })}`} subject={v.kind === "store" ? "Your visit" : "Your video call"} />}
              {v.status === "booked" && <div className="flex flex-wrap gap-2">{past ? <><Button size="small" variant="secondary" disabled={save.isPending} onClick={() => save.mutate({ id: v.id, status: "done" })}>Came</Button><Button size="small" variant="secondary" disabled={save.isPending} onClick={() => save.mutate({ id: v.id, status: "missed" })}>Did not come</Button></> : <Button size="small" variant="transparent" disabled={save.isPending} onClick={() => cancel(v)}>Cancel booking</Button>}</div>}
            </div>
          </div>
        }}
      </List>
    </div>
  )
}
export const config = defineRouteConfig({ label: "Visits", icon: Calendar, rank: 5.5 })
export default VisitsPage
