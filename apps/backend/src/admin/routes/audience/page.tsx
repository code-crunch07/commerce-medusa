import { defineRouteConfig } from "@medusajs/admin-sdk"
import { Envelope } from "@medusajs/icons"
import { Button, Container, Heading, StatusBadge, Text } from "@medusajs/ui"
import { useQuery } from "@tanstack/react-query"
import { download } from "../../lib/csv"
import { Empty } from "../../lib/empty"
import { request, when } from "../../lib/request"

type Data = { total: number; confirmed: number; waiting: number; subscribers: { id: string; email: string; status: "pending" | "confirmed" | "unsubscribed"; created_at: string }[]; alerts: { title: string; option: string; count: number }[] }
const STATE = { pending: ["Not confirmed", "orange"], confirmed: ["Confirmed", "green"], unsubscribed: ["Unsubscribed", "grey"] } as const
const save = (d: Data) => download("etzin-newsletter.csv", [["Email", "Signed up"], ...d.subscribers.filter((s) => s.status === "confirmed").map((s) => [s.email, s.created_at.slice(0, 10)])])
const AudiencePage = () => {
  const { data: d, error } = useQuery({ queryKey: ["audience"], queryFn: () => request<Data>("/admin/audience") })
  if (!d) return <Container><Text className="text-ui-fg-subtle">{error?.message ?? "Loading…"}</Text></Container>
  return (
    <div className="flex flex-col gap-3">
      <Container className="divide-y p-0">
        <div className="flex flex-wrap items-center justify-between gap-3 px-6 py-4"><div><Heading>Newsletter</Heading><Text size="small" className="text-ui-fg-subtle">{d.confirmed} confirmed of {d.total}. Only email people who have confirmed.</Text></div><Button size="small" variant="secondary" disabled={!d.confirmed} onClick={() => save(d)}>Download confirmed emails</Button></div>
        {!d.subscribers.length ? <Empty icon={Envelope} title="No sign-ups yet" text="Emails from the form at the bottom of your website appear here." /> : d.subscribers.slice(0, 100).map((s) => <div key={s.id} className="flex flex-wrap items-center justify-between gap-2 px-6 py-3"><Text size="small" className="min-w-0 flex-1 break-all">{s.email}</Text><StatusBadge color={STATE[s.status][1]}>{STATE[s.status][0]}</StatusBadge><Text size="small" className="text-ui-fg-subtle">{when(s.created_at)}</Text></div>)}
        {d.subscribers.length > 100 && <Text size="small" className="text-ui-fg-subtle px-6 py-4">Showing the latest 100.</Text>}
      </Container>
      <Container className="divide-y p-0">
        <div className="px-6 py-4"><Heading level="h2">Waiting for stock</Heading><Text size="small" className="text-ui-fg-subtle">Customers get one email when the product is back.</Text></div>
        {!d.alerts.length ? <Text size="small" className="text-ui-fg-subtle px-6 py-6">Nobody is waiting.</Text> : d.alerts.map((a, i) => <div key={i} className="flex items-center justify-between gap-3 px-6 py-3"><Text size="small">{a.title}{a.option && ` (${a.option})`}</Text><Text size="small" weight="plus">{a.count} waiting</Text></div>)}
      </Container>
    </div>
  )
}
export const config = defineRouteConfig({ label: "Sign-ups", icon: Envelope, rank: 6 })
export default AudiencePage
