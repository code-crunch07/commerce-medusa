import { defineRouteConfig } from "@medusajs/admin-sdk"
import { ChatBubbleLeftRight } from "@medusajs/icons"
import { Button, Container, StatusBadge, Text, Textarea, toast } from "@medusajs/ui"
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query"
import { useEffect, useState } from "react"
import { Link } from "react-router-dom"
import { Empty } from "../../lib/empty"
import { List } from "../../lib/list"
import { request, when } from "../../lib/request"

type Message = { me?: boolean; note?: boolean; staff?: boolean; text: string }
type Chat = { id: string; first: string; added: string | null; created_at: string; cost: number; ordered: boolean; whatsapp: boolean; number: string | null; person: boolean; reachable: boolean; messages: Message[] }
type Now = { claude: boolean; on: boolean; whatsapp: boolean; waiting: number; max: number | null; month: number; day: number }
const usd = (n: number) => `$${n < 1 && n > 0 ? n.toFixed(3) : n.toFixed(2)}`

/** Answering a WhatsApp customer in person. The helper stays quiet until it is switched back on. */
const Reply = ({ c }: { c: Chat }) => {
  const client = useQueryClient(), [v, setV] = useState("")
  const send = useMutation({ mutationFn: (b: { text?: string; helper?: true }) => request(`/admin/assistant/${c.id}`, b), onSuccess: (_, b) => { client.invalidateQueries({ queryKey: ["chats"] }); client.invalidateQueries({ queryKey: ["assistant"] }); if (b.text) setV(""); toast.success(b.text ? "Sent on WhatsApp" : "The helper answers again") }, onError: (e) => toast.error(e.message) })
  if (!c.reachable) return <Text size="small" className="text-ui-fg-subtle">WhatsApp only lets you reply within 24 hours of the customer's last message.</Text>
  return (
    <form className="flex flex-col gap-2" onSubmit={(e) => { e.preventDefault(); if (v.trim()) send.mutate({ text: v.trim() }) }}>
      <Textarea aria-label="Your reply on WhatsApp" placeholder="Write a reply" rows={2} maxLength={2000} value={v} onChange={(e) => setV(e.target.value)} />
      <div className="flex flex-wrap items-center gap-2"><Button type="submit" size="small" disabled={!v.trim()} isLoading={send.isPending}>Send on WhatsApp</Button>{c.person ? <Button type="button" size="small" variant="secondary" disabled={send.isPending} onClick={() => send.mutate({ helper: true })}>Let the helper answer again</Button> : <Text size="small" className="text-ui-fg-subtle">The helper stops in this chat when you reply.</Text>}</div>
    </form>
  )
}
const Row = ({ c }: { c: Chat }) => {
  const [open, setOpen] = useState(false)
  return (
    <div className="flex flex-col gap-3 px-6 py-4">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="min-w-0 flex-1 basis-60"><Text weight="plus" className="break-words">{c.first}</Text><Text size="small" className="text-ui-fg-subtle">{when(c.created_at)}, {c.whatsapp ? `WhatsApp${c.number ? ` ${c.number}` : ""}` : "website"}, cost {usd(c.cost)}</Text>{c.added && <Text size="small">Added {c.added}</Text>}</div>
        <div className="flex flex-wrap items-center gap-3">{c.person && <StatusBadge color="red">{c.messages.at(-1)?.staff ? "You are answering" : "Waiting for you"}</StatusBadge>}<StatusBadge color={c.ordered ? "green" : c.added ? "orange" : "grey"}>{c.ordered ? "Ordered" : c.added ? "In the cart, not ordered" : "Nothing added"}</StatusBadge><Button size="small" variant="secondary" aria-expanded={open} onClick={() => setOpen(!open)}>{open ? "Close" : "Read chat"}</Button></div>
      </div>
      {open && <div className="bg-ui-bg-subtle flex flex-col gap-2 border p-4">{c.messages.map((m, i) => m.note ? <Text key={i} size="small" className="text-ui-fg-subtle">{m.text}</Text> : <Text key={i} size="small" className="break-words"><b className="font-medium">{m.me ? "Customer" : m.staff ? "You" : "Helper"}:</b> {m.text}</Text>)}{c.whatsapp && <Reply c={c} />}</div>}
    </div>
  )
}
const AssistantPage = () => {
  const client = useQueryClient(), { data: d, dataUpdatedAt } = useQuery({ queryKey: ["assistant", "now"], queryFn: () => request<Now>("/admin/assistant"), refetchInterval: 30_000 }), full = !!d?.max && (d.month >= d.max || d.day >= d.max / 5)
  // New WhatsApp messages show up without a reload.
  useEffect(() => { client.invalidateQueries({ queryKey: ["chats"] }) }, [client, dataUpdatedAt])
  return (
    <div className="flex flex-col gap-3">
      {d && <Container className="p-0"><div className="flex flex-wrap items-center justify-between gap-3 px-6 py-4">
        <div className="min-w-0"><div className="flex flex-wrap items-center gap-2"><Text weight="plus">Shopping helper</Text><StatusBadge color={full ? "orange" : d.on ? "green" : "grey"}>{full ? "Limit reached" : d.on ? "On" : "Off"}</StatusBadge></div>
          <Text size="small" className="text-ui-fg-subtle">{d.on ? `About ${usd(d.month)} of $${d.max} used this month, ${usd(d.day)} today.${full ? " Website visitors see the simple support chat for now, and WhatsApp customers wait for you." : ""}` : d.claude ? "Helps customers choose and fills their checkout. Customers pay by themselves." : "Connect Claude AI first, then switch the helper on."}</Text></div>
        <div className="flex gap-2">{d.on && <Button size="small" variant="secondary" asChild><Link to="/integrations?open=whatsapp">{d.whatsapp ? "WhatsApp settings" : "Add WhatsApp"}</Link></Button>}<Button size="small" variant={d.on ? "secondary" : "primary"} asChild><Link to={`/integrations?open=${d.claude ? "assistant" : "claude"}`}>{d.on ? "Change" : d.claude ? "Set up" : "Connect Claude AI"}</Link></Button></div>
      </div></Container>}
      <List<Chat> title="Chats" about="Phone numbers and emails typed in a chat are removed. Chats are deleted after 60 days." path="/admin/assistant" name="chats" search="First message or product" states={[["all", "All"], ["person", "Waiting for a person"], ["whatsapp", "WhatsApp"], ["cart", "Added to the cart"]]} waiting={d?.waiting} waitingOn="person"
        empty={(f) => <Empty icon={ChatBubbleLeftRight} title={f ? "No chats match" : "No chats here"} text={f ? "Try another word." : "Chats with the shopping helper appear here."} />}>
        {(c) => <Row key={c.id} c={c} />}
      </List>
    </div>
  )
}
export const config = defineRouteConfig({ label: "Shopping helper", icon: ChatBubbleLeftRight, rank: 5.6 })
export default AssistantPage
