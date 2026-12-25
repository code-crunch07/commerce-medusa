import { defineRouteConfig } from "@medusajs/admin-sdk"
import { ChatBubbleLeftRight } from "@medusajs/icons"
import { Button, Container, StatusBadge, Text } from "@medusajs/ui"
import { useQuery } from "@tanstack/react-query"
import { useState } from "react"
import { Link } from "react-router-dom"
import { Empty } from "../../lib/empty"
import { List } from "../../lib/list"
import { request, when } from "../../lib/request"

type Message = { me?: boolean; note?: boolean; text: string }
type Chat = { id: string; first: string; added: string | null; created_at: string; cost: number; ordered: boolean; messages: Message[] }
type Now = { claude: boolean; on: boolean; max: number | null; month: number; day: number }
const usd = (n: number) => `$${n < 1 && n > 0 ? n.toFixed(3) : n.toFixed(2)}`

const Row = ({ c }: { c: Chat }) => {
  const [open, setOpen] = useState(false)
  return (
    <div className="flex flex-col gap-3 px-6 py-4">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="min-w-0 flex-1 basis-60"><Text weight="plus" className="break-words">{c.first}</Text><Text size="small" className="text-ui-fg-subtle">{when(c.created_at)}, cost {usd(c.cost)}</Text>{c.added && <Text size="small">Added {c.added}</Text>}</div>
        <div className="flex items-center gap-3"><StatusBadge color={c.ordered ? "green" : c.added ? "orange" : "grey"}>{c.ordered ? "Ordered" : c.added ? "In the cart, not ordered" : "Nothing added"}</StatusBadge><Button size="small" variant="secondary" aria-expanded={open} onClick={() => setOpen(!open)}>{open ? "Close" : "Read chat"}</Button></div>
      </div>
      {open && <div className="bg-ui-bg-subtle flex flex-col gap-2 border p-4">{c.messages.map((m, i) => m.note ? <Text key={i} size="small" className="text-ui-fg-subtle">{m.text}</Text> : <Text key={i} size="small" className="break-words"><b className="font-medium">{m.me ? "Customer" : "Helper"}:</b> {m.text}</Text>)}</div>}
    </div>
  )
}
const AssistantPage = () => {
  const { data: d } = useQuery({ queryKey: ["assistant", "now"], queryFn: () => request<Now>("/admin/assistant") }), full = !!d?.max && (d.month >= d.max || d.day >= d.max / 5)
  return (
    <div className="flex flex-col gap-3">
      {d && <Container className="p-0"><div className="flex flex-wrap items-center justify-between gap-3 px-6 py-4">
        <div className="min-w-0"><div className="flex flex-wrap items-center gap-2"><Text weight="plus">Shopping helper</Text><StatusBadge color={full ? "orange" : d.on ? "green" : "grey"}>{full ? "Limit reached" : d.on ? "On" : "Off"}</StatusBadge></div>
          <Text size="small" className="text-ui-fg-subtle">{d.on ? `About ${usd(d.month)} of $${d.max} used this month, ${usd(d.day)} today.${full ? " Customers see the simple support chat for now." : ""}` : d.claude ? "Helps customers choose and fills their checkout. Customers pay by themselves." : "Connect Claude AI first, then switch the helper on."}</Text></div>
        <Button size="small" variant={d.on ? "secondary" : "primary"} asChild><Link to={`/integrations?open=${d.claude ? "assistant" : "claude"}`}>{d.on ? "Change" : d.claude ? "Set up" : "Connect Claude AI"}</Link></Button>
      </div></Container>}
      <List<Chat> title="Chats" about="Phone numbers and emails are removed. Chats are deleted after 60 days." path="/admin/assistant" name="chats" search="First message or product" states={[["all", "All"], ["cart", "Added to the cart"]]}
        empty={(f) => <Empty icon={ChatBubbleLeftRight} title={f ? "No chats match" : "No chats here"} text={f ? "Try another word." : "Chats with the shopping helper appear here."} />}>
        {(c) => <Row key={c.id} c={c} />}
      </List>
    </div>
  )
}
export const config = defineRouteConfig({ label: "Shopping helper", icon: ChatBubbleLeftRight, rank: 5.6 })
export default AssistantPage
