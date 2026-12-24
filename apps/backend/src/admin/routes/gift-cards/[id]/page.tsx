import { Button, Container, Copy, Heading, Input, StatusBadge, Text, toast, usePrompt } from "@medusajs/ui"
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query"
import { useState } from "react"
import { Link, useParams } from "react-router-dom"
import { day } from "../../../lib/customers"
import { Wait } from "../../../lib/empty"
import { Field, Part } from "../../../lib/fields"
import { type CardEntry, cardLook, type GiftCard } from "../../../lib/gift-cards"
import { rupees } from "../../../lib/quotes"
import { request, when } from "../../../lib/request"

const WHY: Record<CardEntry["kind"], string> = { issue: "Card made", use: "Used on order", back: "Returned from order", change: "Changed by you" }
const CardPage = () => {
  const { id } = useParams(), client = useQueryClient(), ask = usePrompt(), path = `/admin/gift-cards/${id}`, { data: d, error } = useQuery({ queryKey: ["cards", "one", id], queryFn: () => request<{ card: GiftCard; entries: CardEntry[]; emails: boolean }>(path) })
  const [email, setEmail] = useState<string | null>(null), [sum, setSum] = useState(""), [note, setNote] = useState("")
  const act = useMutation({ mutationFn: ({ body }: { body: object; say: string }) => request(path, body), onSuccess: (_, { say }) => { client.invalidateQueries({ queryKey: ["cards"] }); toast.success(say) }, onError: (e) => toast.error(e.message) })
  if (error) return <Container><Text>{error.message}</Text></Container>
  if (!d) return <Container className="p-0"><Wait /></Container>
  const k = d.card, s = cardLook(k), to = email ?? k.to_email ?? ""
  const change = (sign: 1 | -1) => { const n = Number(sum); if (!n || n < 0) { toast.error("Enter an amount."); return } act.mutate({ body: { action: "change", amount: sign * n, note }, say: sign > 0 ? `${rupees(n)} added` : `${rupees(n)} taken off` }, { onSuccess: () => { setSum(""); setNote("") } }) }
  const block = async () => { if (k.blocked || (await ask({ title: "Stop this gift card?", description: "The code no longer works at checkout. You can switch it on again later.", confirmText: "Stop card", cancelText: "Go back" }))) act.mutate({ body: { action: "block", on: !k.blocked }, say: k.blocked ? "The card works again" : "The card is stopped" }) }
  return (
    <div className="flex flex-col gap-3">
      <Container className="p-0">
        <div className="flex flex-wrap items-center justify-between gap-3 px-6 py-4"><div><div className="flex flex-wrap items-center gap-2"><Heading>{rupees(k.left)} left</Heading><StatusBadge color={s.color}>{s.label}</StatusBadge></div><Text size="small" className="text-ui-fg-subtle">Made with {rupees(k.amount)}{k.expires_at && `, works until ${day(k.expires_at)}`}</Text></div><Button size="small" variant="secondary" isLoading={act.isPending} onClick={block}>{k.blocked ? "Switch on again" : "Stop card"}</Button></div>
        <dl className="etz-facts border-t"><div><dt>Code</dt><dd className="flex items-center gap-2 whitespace-nowrap" style={{ fontSize: 14 }}>{k.code}<Copy content={k.code} /></dd></div><div><dt>For</dt><dd style={{ fontSize: 15 }}>{k.to_name}</dd></div><div><dt>From</dt><dd style={{ fontSize: 15 }}>{k.from_name || "Your shop"}</dd></div><div><dt>Bought in</dt><dd style={{ fontSize: 15 }}>{k.order_id ? <Link className="text-ui-fg-interactive" to={`/orders/${k.order_id}`}>Order {k.order_number}</Link> : "Made by you"}</dd></div></dl>
        {k.test && <Text size="small" className="border-t px-6 py-4">This card comes from a test order. It stops working once Razorpay is connected.</Text>}
        {k.message && <Text size="small" className="whitespace-pre-line break-words border-t px-6 py-4">{k.message}</Text>}
      </Container>
      <Part title="Send by email" text={!d.emails ? "Emails are off until you connect Brevo under Integrations. You can copy the code and send it yourself." : k.sent_at ? `Sent on ${when(k.sent_at)}.` : k.to_email && k.send_on ? `Goes out on ${when(k.send_on)}.` : "Not sent yet."}>
        <form className="flex flex-wrap items-end gap-3" onSubmit={(e) => { e.preventDefault(); act.mutate({ body: { action: "send", email: to }, say: "Gift card sent" }) }}><div className="min-w-0 flex-1 basis-64"><Field id="k-to" label="Email"><Input id="k-to" type="email" value={to} onChange={(e) => setEmail(e.target.value)} /></Field></div><Button type="submit" variant="secondary" disabled={!d.emails || k.blocked || act.isPending}>{k.sent_at ? "Send again" : "Send now"}</Button></form>
      </Part>
      <Part title="Change the balance" text="For example to put money back after a return.">
        <div className="grid gap-4 sm:grid-cols-2"><Field id="k-sum" label="Amount in rupees"><Input id="k-sum" type="number" min={1} value={sum} onChange={(e) => setSum(e.target.value)} /></Field><Field id="k-why" label="Reason"><Input id="k-why" maxLength={200} value={note} onChange={(e) => setNote(e.target.value)} /></Field></div>
        <div className="flex gap-2"><Button type="button" variant="secondary" disabled={act.isPending} onClick={() => change(1)}>Add money</Button><Button type="button" variant="secondary" disabled={act.isPending} onClick={() => change(-1)}>Take money off</Button></div>
      </Part>
      <Container className="p-0"><div className="border-b px-6 py-4"><Heading level="h2">History</Heading></div>
        {d.entries.map((e) => <div key={e.id} className="etz-row"><div className="min-w-0 flex-1"><Text>{WHY[e.kind]}{e.order_id && e.kind !== "issue" && <> <Link className="text-ui-fg-interactive" to={`/orders/${e.order_id}`}>{e.order_number}</Link></>}{e.note && `: ${e.note}`}</Text><Text size="small" className="text-ui-fg-subtle">{when(e.created_at)}</Text></div><Text weight="plus">{e.amount > 0 ? "+" : "−"}{rupees(Math.abs(e.amount))}</Text></div>)}</Container>
    </div>
  )
}
export default CardPage
