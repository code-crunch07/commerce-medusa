import { shopName } from "../../../lib/brand"
import { Check } from "@medusajs/icons"
import { Button, Container, Heading, StatusBadge, Text, Textarea, toast, usePrompt } from "@medusajs/ui"
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query"
import { useRef, useState } from "react"
import { Link, useParams } from "react-router-dom"
import { ContactButtons, day } from "../../../lib/customers"
import { Wait } from "../../../lib/empty"
import { Field } from "../../../lib/fields"
import { Shot } from "../../../lib/groups"
import { Pick } from "../../../lib/offers"
import { COUNTS } from "../../../lib/overview"
import { rupees } from "../../../lib/quotes"
import { request, when } from "../../../lib/request"
import { ago, type ReturnDetail, RETURN } from "../../../lib/returns"

type Act = "approved" | "declined" | "done"
const DO: Record<Act, [string, string]> = { approved: ["Approve", "Return approved"], declined: ["Decline", "Return declined"], done: ["Mark complete", "Return complete"] }
/** Ready-made first lines. One that ends open has to be finished before it can be sent. */
const starters = (act: Act, { request: r, address, order }: ReturnDetail): [string, string][] => act === "approved"
  ? [["Customer sends it", `Please pack the item in its original box with the invoice, and write order number ${r.order_number} on the parcel. Send it to:\n${shopName()}\n${address.join("\n")}`], ["We collect it", "Our courier will collect the item from your address. Please keep it packed in its original box with the invoice."]]
  : act === "declined" ? [["Give a reason", "We have checked your request, but we cannot accept this return because "]]
  : r.kind === "refund" ? [["Refund sent", `We have refunded ${order?.refunded ? rupees(order.refunded) : "your payment"} to the way you paid. It can take a few working days to show in your account.`]] : [["Replacement sent", "We have sent your replacement. The tracking number is "]]

const Answer = ({ d, done }: { d: ReturnDetail; done: (sent: string) => void }) => {
  const { request: r, order: o } = d, acts: Act[] = r.status === "new" ? ["approved", "declined"] : r.status === "approved" ? ["done", "declined"] : ["approved"]
  const [act, setAct] = useState<Act>(acts[0]), [reply, setReply] = useState(""), box = useRef<HTMLTextAreaElement>(null), client = useQueryClient(), ask = usePrompt()
  const ready = starters(act, d), open = ready.some(([, t]) => t.endsWith(" ") && t.trim() === reply.trim()), owed = act === "done" && r.kind === "refund" && !!o && !o.test && o.paid > 0 && !o.refunded
  const save = useMutation({
    mutationFn: () => request<{ emailed: boolean }>(`/admin/return-requests/${r.id}`, { status: act, reply }),
    onSuccess: ({ emailed }) => { for (const k of [["requests"], COUNTS, ["overview"]]) client.invalidateQueries({ queryKey: k }); toast.success(emailed ? `${DO[act][1]}. The customer has an email.` : `${DO[act][1]}. Now tell the customer.`); done(emailed ? "" : reply.trim()) }, onError: (e) => toast.error(e.message),
  })
  const submit = async () => {
    if (owed && !(await ask({ title: "Complete without a refund?", description: `No refund is recorded on order ${r.order_number}. This page does not move any money.`, confirmText: "Complete anyway", cancelText: "Go back" }))) return
    save.mutate()
  }
  return (
    <Container className="p-0">
      <div className="border-b px-6 py-4"><Heading level="h2">{r.status === "new" ? "Answer the customer" : r.status === "approved" ? "When the item is back" : "Changed your mind?"}</Heading><Text size="small" className="text-ui-fg-subtle">{d.emails ? "Your message goes out by email, and shows in their account." : "Your message shows in their account. Emails are off until you connect Brevo under Integrations."}</Text></div>
      <form className="flex flex-col gap-5 px-6 py-5" onSubmit={(e) => { e.preventDefault(); submit() }}>
        {acts.length > 1 && <Pick label="Your decision" value={act} options={acts.map((a) => [a, DO[a][0]])} onChange={(a) => { setAct(a); setReply("") }} />}
        {act === "done" && <div className="etz-check"><Text size="small" weight="plus">{r.kind === "refund" ? (o?.refunded ? `${rupees(o.refunded)} is refunded on this order` : "Refund first") : "Send the replacement first"}</Text><Text size="small">{r.kind === "refund" ? (o?.test ? "This is a test order, so there is no money to give back." : <>Refunds are made on the order. <Link className="text-ui-fg-interactive" to={o?.paid ? `/orders/${r.order_id}/refund` : `/orders/${r.order_id}`}>Open the refund form</Link></>) : <>Make the exchange on <Link className="text-ui-fg-interactive" to={`/orders/${r.order_id}`}>the order</Link>, or send a new parcel yourself.</>}</Text></div>}
        <Field id="r-reply" label={act === "declined" ? "Message" : "Message (optional)"} hint={act === "declined" ? "Needed, so the customer knows why." : undefined}>
          <div className="flex flex-wrap gap-2">{ready.map(([l, t]) => <Button key={l} type="button" size="small" variant="secondary" onClick={() => { setReply(t); setTimeout(() => { box.current?.focus(); box.current?.setSelectionRange(t.length, t.length) }) }}>{l}</Button>)}</div>
          <Textarea ref={box} id="r-reply" rows={6} maxLength={1000} value={reply} onChange={(e) => setReply(e.target.value)} />
        </Field>
        <Button type="submit" className="self-start" variant={act === "declined" ? "danger" : "primary"} isLoading={save.isPending} disabled={open || (act === "declined" && !reply.trim())}>{DO[act][0]}{d.emails ? " and email the customer" : ""}</Button>
      </form>
    </Container>
  )
}

/** One return: what came back and why, the customer, and the next step. */
const ReturnPage = () => {
  const { id = "" } = useParams(), [tell, setTell] = useState<string | null>(null)
  const { data: d, error } = useQuery({ queryKey: ["requests", "one", id], queryFn: () => request<ReturnDetail>(`/admin/return-requests/${id}`), retry: false })
  if (error) return <Container><Text>{error.message}</Text><Link className="text-ui-fg-interactive text-sm" to="/returns">Back to Returns</Link></Container>
  if (!d) return <Container className="p-0"><Wait /></Container>
  const { request: r, order: o } = d, steps: [string, string, boolean][] = r.status === "declined" ? [["Asked", when(r.created_at), true], ["Declined", when(r.updated_at), true]] : [["Asked", when(r.created_at), true], ["Approved", r.status === "approved" ? when(r.updated_at) : r.status === "done" ? "" : "Not yet", r.status !== "new"], ["Complete", r.status === "done" ? when(r.updated_at) : "Not yet", r.status === "done"]]
  const first = r.name.includes("@") ? "" : r.name.split(" ")[0]
  return (
    <div className="flex flex-col gap-3">
      <Container className="etz-steps etz-few p-0">
        <div className="flex flex-wrap items-center justify-between gap-3 px-6 py-5"><div className="min-w-0"><div className="flex flex-wrap items-center gap-2"><Heading className="!text-lg">{r.kind === "refund" ? "Refund" : "Replacement"} for order {r.order_number}</Heading><StatusBadge color={RETURN[r.status].color}>{RETURN[r.status].label}</StatusBadge></div><Text size="small" className="text-ui-fg-subtle">{r.name}, asked {ago(r.created_at).toLowerCase()}</Text></div><div className="flex gap-2"><Button size="small" variant="transparent" asChild><Link to="/returns">All returns</Link></Button><Button size="small" variant="secondary" asChild><Link to={`/orders/${r.order_id}`}>Open the order</Link></Button></div></div>
        <ol>{steps.map(([name, at, ok], i) => <li key={name} data-done={ok || undefined} aria-current={!ok && steps[i - 1]?.[2] ? "step" : undefined}><i aria-hidden="true">{ok && <Check />}</i><span><b>{name}</b><small>{at}</small></span></li>)}</ol>
      </Container>
      <div className="grid grid-cols-1 items-start gap-3 xl:grid-cols-[minmax(0,1fr)_340px]">
        <div className="flex min-w-0 flex-col gap-3">
          <Container className="divide-y p-0">
            <div className="px-6 py-5"><Text weight="plus">{r.reason}</Text>{r.note ? <Text className="whitespace-pre-wrap break-words pt-1">{r.note}</Text> : <Text size="small" className="text-ui-fg-subtle">The customer wrote no note.</Text>}</div>
            {r.items.map((i) => <div key={i.id} className="etz-row"><Shot src={i.photo} /><div className="etz-who"><Text weight="plus">{i.name}</Text><Text size="small" className="text-ui-fg-subtle">{[i.option, `${i.qty} piece${i.qty === 1 ? "" : "s"}`].filter(Boolean).join(", ")}</Text></div>{i.price != null && <Text className="etz-sum">{rupees(i.price)}</Text>}</div>)}
          </Container>
          {tell !== null && <Container className="etz-check flex flex-col gap-3"><div><Text weight="plus">Tell {first || "the customer"} now</Text><Text size="small">No email went out. WhatsApp opens with your message in it.</Text></div><ContactButtons phone={o?.phone} email={r.email} name={first} about={` about the return for order ${r.order_number}${tell ? `. ${tell.replace(/\.$/, "")}` : ""}`} subject={`Your return for Etzin order ${r.order_number}`} /></Container>}
          {r.reply && <Container><Text size="small" weight="plus">Your last message</Text><Text className="whitespace-pre-wrap break-words">{r.reply}</Text></Container>}
          {r.status !== "done" && <Answer key={r.status} d={d} done={(t) => setTell(d.emails && !t ? null : t)} />}
        </div>
        <div className="flex min-w-0 flex-col gap-3">
          <Container className="divide-y p-0">
            <div className="flex flex-col gap-3 px-6 py-4"><div className="min-w-0"><Heading level="h2">{r.name}</Heading><Text size="small" className="text-ui-fg-subtle break-words">{r.email}</Text>{o?.phone && <Text size="small" className="text-ui-fg-subtle">{o.phone}</Text>}{o?.city && <Text size="small" className="text-ui-fg-subtle">{o.city}</Text>}</div><ContactButtons phone={o?.phone} email={r.email} name={first} about={` about the return for order ${r.order_number}`} subject={`Your return for Etzin order ${r.order_number}`} /></div>
            {o ? <dl className="etz-lines px-6 py-4">{([["Ordered", day(o.created_at)], ["Delivered", o.delivered ? day(o.delivered) : "Date not known"], ["Order total", rupees(o.total)], ["Paid for these items", rupees(o.worth)], ["Refunded so far", rupees(o.refunded)]] as const).map(([k, v]) => <div key={k}><dt>{k}</dt><dd>{v}</dd></div>)}</dl> : <Text size="small" className="text-ui-fg-subtle px-6 py-4">The order could not be read.</Text>}
            {o?.test && <Text size="small" className="px-6 py-3">Test order, no money was taken.</Text>}
          </Container>
        </div>
      </div>
    </div>
  )
}
export const handle = { breadcrumb: () => "Return" }
export default ReturnPage
