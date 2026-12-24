import { shopName } from "../lib/brand"
import { defineWidgetConfig } from "@medusajs/admin-sdk"
import type { AdminOrder, DetailWidgetProps } from "@medusajs/framework/types"
import { Check } from "@medusajs/icons"
import { Button, Container, Heading, Text, toast, usePrompt } from "@medusajs/ui"
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query"
import { Link } from "react-router-dom"
import { useCounts } from "../lib/overview"
import { printSlip } from "../lib/packing-slip"
import { request } from "../lib/request"
import { type Req, RETURN } from "../lib/returns"

const latest = (l: (string | null | undefined)[]) => l.filter(Boolean).sort().at(-1) as string | undefined
const when = (d: string) => new Date(d).toLocaleString("en-IN", { day: "numeric", month: "short", hour: "numeric", minute: "2-digit" })
/** At the top of an order: how far it has come, and the one thing to do next. */
const OrderSteps = ({ data }: DetailWidgetProps<AdminOrder>) => {
  const o = data as any, client = useQueryClient(), ask = usePrompt()
  const boxes = ((o.fulfillments ?? []) as any[]).filter((f) => !f.canceled_at), pays = ((o.payment_collections ?? []) as any[]).flatMap((c) => c.payments ?? []), test = pays.some((p) => p.provider_id === "pp_system_default")
  const all = !["not_fulfilled", "partially_fulfilled", "partially_shipped", "partially_delivered", "canceled"].includes(o.fulfillment_status) || !(o.items ?? []).some((i: any) => Number(i.detail?.fulfilled_quantity ?? 0) < Number(i.quantity))
  const every = (k: string) => all && boxes.length > 0 && boxes.every((f) => f[k]), off = o.status === "canceled", paid = latest(pays.map((p) => p.captured_at)), collected = ["captured", "refunded", "partially_refunded"].includes(o.payment_status) || (Number(o.total) <= 0 && ((o.credit_lines ?? []) as any[]).some((l) => l?.reference === "gift-card"))
  const { data: asked } = useQuery({ queryKey: ["requests", "order", o.id], queryFn: () => request<{ requests: Req[] }>(`/admin/return-requests?order_id=${o.id}`) }), back = asked?.requests[0]
  // Gift wrap, the note for the card, and money that came from a gift card.
  const gift = ((o.items ?? []) as any[]).find((i) => i.metadata?.gift && !i.variant_id)?.metadata.gift, cards = ((o.items ?? []) as any[]).filter((i) => i.metadata?.gift_card && !i.variant_id), onlyCards = cards.length > 0 && cards.length === o.items.length
  const credits = ((o.credit_lines ?? []) as any[]).filter((l) => l?.reference === "gift-card"), byCard = credits.reduce((n, l) => n + Number(l.amount), 0)
  // Rings designed on the website: the workshop needs every choice, which Medusa's own order lines do not show.
  const rings = ((o.items ?? []) as any[]).filter((i) => i.metadata?.ring), shop = useCounts().data
  const steps = [
    { name: "Ordered", at: o.created_at, done: true }, { name: "Paid", at: paid, done: collected }, { name: "Packed", at: latest(boxes.map((f) => f.packed_at)), done: every("packed_at") },
    { name: "Shipped", at: latest(boxes.map((f) => f.shipped_at)), done: every("shipped_at") }, { name: "Delivered", at: latest(boxes.map((f) => f.delivered_at)), done: every("delivered_at") },
  ]
  const toPost = boxes.find((f) => !f.shipped_at && !f.delivered_at), moving = boxes.find((f) => f.shipped_at && !f.delivered_at)
  const deliver = useMutation({ mutationFn: (f: string) => request(`/admin/orders/${o.id}/fulfillments/${f}/mark-as-delivered`, {}), onSuccess: () => { client.invalidateQueries({ queryKey: ["orders"] }); client.invalidateQueries({ queryKey: ["overview"] }); toast.success("Marked as delivered") }, onError: (e) => toast.error(e.message) })
  const invoice = useMutation({
    mutationFn: async () => {
      const r = await fetch(`/admin/shop-orders/${o.id}/invoice`, { credentials: "include" })
      if (!r.ok) throw new Error((await r.json().catch(() => ({}))).message || "The invoice could not be made. Please try again.")
      const a = document.createElement("a"), href = URL.createObjectURL(await r.blob()); a.href = href; a.download = `${shopName().replace(/[^A-Za-z0-9]+/g, "-")}-invoice-order-${o.display_id}.pdf`; a.click(); setTimeout(() => URL.revokeObjectURL(href), 10_000)
    }, onError: (e) => toast.error(e.message),
  })
  const go = (to: string, label: string) => <Button asChild><Link to={to}>{label}</Link></Button>
  const next = off ? { title: "This order is cancelled", text: "Nothing to send." }
    : onlyCards ? (collected || test ? { title: "Nothing to pack", text: "The customer has the code. Open Gift cards to see or send it.", act: go("/gift-cards", "Gift cards") } : { title: "Waiting for the payment", text: "The gift card is made as soon as it is paid." })
    : !all ? { title: boxes.length ? "Pack the remaining items" : "Pack this order", text: collected || test ? "Choose the items that go in the box." : "The payment has not arrived yet. Check it before you pack.", act: go("fulfillment", "Pack items") }
    : toPost ? { title: "Ship this order", text: "Add the tracking number once the courier has the parcel.", act: go(`${toPost.id}/create-shipment`, "Add tracking") }
    : moving ? { title: "On the way", text: "Mark it when the parcel has arrived. Customers can ask for a return for 7 days after that.", act: <Button isLoading={deliver.isPending} onClick={async () => { if (await ask({ title: "Mark as delivered?", description: "This cannot be undone.", confirmText: "Mark as delivered", cancelText: "Cancel", variant: "confirmation" })) deliver.mutate(moving.id) }}>Mark as delivered</Button> }
    : { title: "Delivered", text: "Nothing left to do." }
  return (
    <Container className="etz-first etz-steps p-0">
      <div className="flex flex-wrap items-center justify-between gap-4 px-6 py-5">
        <div className="min-w-0 flex-1 basis-64"><Heading level="h2">{next.title}</Heading><Text size="small" className="text-ui-fg-subtle">{test && !off && <b className="text-ui-fg-base font-medium">Test order, no money was taken. </b>}{next.text}</Text></div>
        <div className="flex flex-wrap gap-2">
          {!off && !onlyCards && <Button variant="secondary" onClick={() => { if (!printSlip(o)) toast.error("Allow pop-ups for this page to print the packing slip.") }}>Packing slip</Button>}
          {!off && !test && !onlyCards && (o.payment_status === "captured" || (collected && byCard > 0)) && <Button variant="secondary" isLoading={invoice.isPending} onClick={() => invoice.mutate()}>GST invoice</Button>}
          {"act" in next && next.act}
        </div>
      </div>
      {back && <div className="etz-check mx-6 mb-5 flex flex-wrap items-center justify-between gap-3"><Text size="small"><b className="font-medium">The customer asked for a {back.kind === "refund" ? "refund" : "replacement"}.</b> {back.reason}. {RETURN[back.status].label}.</Text><Link className="text-ui-fg-interactive text-sm font-medium" to={`/returns/${back.id}`}>Open the request</Link></div>}
      {!off && gift && <div className="etz-check mx-6 mb-5"><Text size="small" weight="plus">{gift.wrap ? "Gift wrap this order" : "Add a gift note"}</Text>{gift.message ? <Text size="small" className="whitespace-pre-line break-words">{gift.message}{gift.from && `\n${gift.from}`}</Text> : <Text size="small">No note.</Text>}<Text size="small" className="text-ui-fg-subtle">{gift.message ? "The note is also on the packing slip." : "The packing slip shows no prices."}</Text></div>}
      {byCard > 0 && <div className="etz-check mx-6 mb-5"><Text size="small"><b className="font-medium">₹{byCard.toLocaleString("en-IN")} paid by gift card.</b> {off ? "It is back on the card." : <>For a return, <Link className="text-ui-fg-interactive" to={`/gift-cards/${credits[0].reference_id}`}>put the money back on the card</Link>.</>}</Text></div>}
      {!off && rings.map((i) => <div key={i.id} className="etz-check mx-6 mb-5 flex flex-wrap items-center justify-between gap-3"><Text size="small" className="min-w-0 flex-1 basis-64"><b className="font-medium">{Number(i.quantity) > 1 ? `Make ${Number(i.quantity)} of this ring` : "Ring to make"}: {i.product_title}.</b> {i.variant_title}. About {i.metadata.ring_grams} g of gold.</Text>{shop?.store_url && <a className="text-ui-fg-interactive text-sm font-medium" href={`${shop.store_url}/build?ring=${encodeURIComponent(i.metadata.ring)}`} target="_blank" rel="noopener noreferrer">See it in 3D</a>}</div>)}
      {!off && !onlyCards && <ol>{steps.map((s, i) => <li key={s.name} data-done={s.done || undefined} aria-current={!s.done && steps[i - 1]?.done ? "step" : undefined}><i aria-hidden="true">{s.done && <Check />}</i><span><b>{s.name}</b>{s.done ? s.at && <small>{when(s.at)}</small> : <small>{i === 1 && test ? "Test payment" : "Not yet"}</small>}</span></li>)}</ol>}
    </Container>
  )
}

export const config = defineWidgetConfig({ zone: "order.details.before" })
export default OrderSteps
