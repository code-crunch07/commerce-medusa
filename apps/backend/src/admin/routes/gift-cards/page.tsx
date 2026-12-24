import { defineRouteConfig } from "@medusajs/admin-sdk"
import { ChevronRightMini, CreditCard } from "@medusajs/icons"
import { Button, Container, FocusModal, Input, Select, StatusBadge, Text, Textarea, toast } from "@medusajs/ui"
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query"
import { useState } from "react"
import { Link, useNavigate } from "react-router-dom"
import { day } from "../../lib/customers"
import { Empty } from "../../lib/empty"
import { Field } from "../../lib/fields"
import { cardLook, type GiftCard } from "../../lib/gift-cards"
import { List } from "../../lib/list"
import { rupees } from "../../lib/quotes"
import { request } from "../../lib/request"

const START = { amount: "", months: "12", to_name: "", to_email: "", message: "", note: "" }
const Make = ({ emails }: { emails: boolean }) => {
  const [open, setOpen] = useState(false), [v, setV] = useState(START), client = useQueryClient(), go = useNavigate(), set = (k: keyof typeof START) => (e: { target: { value: string } }) => setV({ ...v, [k]: e.target.value })
  const save = useMutation({ mutationFn: () => request<{ id: string; emailed: boolean }>("/admin/gift-cards", { ...v, amount: Number(v.amount) || undefined, months: Number(v.months) }), onSuccess: ({ id, emailed }) => { client.invalidateQueries({ queryKey: ["cards"] }); setOpen(false); setV(START); toast.success(emailed ? "Gift card made and sent" : "Gift card made"); go(`/gift-cards/${id}`) }, onError: (e) => toast.error(e.message) })
  return <FocusModal open={open} onOpenChange={setOpen}><FocusModal.Trigger asChild><Button size="small">Make a gift card</Button></FocusModal.Trigger>
    <FocusModal.Content><FocusModal.Header><Button size="small" type="submit" form="make-card" isLoading={save.isPending}>Make gift card</Button></FocusModal.Header>
      <FocusModal.Body className="overflow-y-auto"><form id="make-card" className="mx-auto flex w-full max-w-lg flex-col gap-5 px-6 py-10" onSubmit={(e) => { e.preventDefault(); save.mutate() }}>
        <div><FocusModal.Title>Make a gift card</FocusModal.Title><FocusModal.Description className="text-ui-fg-subtle">For example to say sorry, or for a card you sold in the shop.</FocusModal.Description></div>
        <Field id="k-amount" label="Amount in rupees"><Input id="k-amount" type="number" min={1} step={1} required value={v.amount} onChange={set("amount")} /></Field>
        <Field id="k-months" label="Works for"><Select value={v.months} onValueChange={(months) => setV({ ...v, months })}><Select.Trigger id="k-months"><Select.Value /></Select.Trigger><Select.Content>{["3", "6", "12", "24", "36"].map((m) => <Select.Item key={m} value={m}>{m} months</Select.Item>)}</Select.Content></Select></Field>
        <Field id="k-name" label="Who is it for?"><Input id="k-name" required maxLength={60} value={v.to_name} onChange={set("to_name")} /></Field>
        <Field id="k-email" label="Their email (optional)" hint={emails ? "We send the card there at once." : "Emails are off until you connect Brevo under Integrations. You can copy the code instead."}><Input id="k-email" type="email" value={v.to_email} onChange={set("to_email")} /></Field>
        <Field id="k-message" label="Message (optional)"><Textarea id="k-message" rows={3} maxLength={300} value={v.message} onChange={set("message")} /></Field>
        <Field id="k-note" label="Your own note (optional)" hint="Only you see this."><Input id="k-note" maxLength={200} value={v.note} onChange={set("note")} /></Field>
      </form></FocusModal.Body></FocusModal.Content></FocusModal>
}
type Data = { rules: { amounts: number[]; months: number } | null; owed: number; live: number; emails: boolean }
const GiftCardsPage = () => {
  const { data: d } = useQuery({ queryKey: ["cards", "rules"], queryFn: () => request<Data>("/admin/gift-cards?limit=1") }), r = d?.rules
  return (
    <div className="flex flex-col gap-3">
      {d && <Container className="p-0">
        <div className="flex flex-wrap items-center justify-between gap-3 px-6 py-4">
          <div className="min-w-0"><div className="flex flex-wrap items-center gap-2"><Text weight="plus">Gift cards on your website</Text><StatusBadge color={r ? "green" : "grey"}>{r ? "For sale" : "Off"}</StatusBadge></div>
            <Text size="small" className="text-ui-fg-subtle">{r ? `${r.amounts.map(rupees).join(", ")}, or the customer's own amount. Each works for ${r.months} months.` : "Customers buy a card online and the person who gets it pays with the code. Choose the amounts, then switch it on."}</Text></div>
          <Button size="small" variant={r ? "secondary" : "primary"} asChild><Link to="/integrations?open=gift_cards">{r ? "Change" : "Set up gift cards"}</Link></Button>
        </div>
        {d.live > 0 && <div className="border-t px-6 py-4"><Text weight="plus">{rupees(d.owed)} can still be spent</Text><Text size="small" className="text-ui-fg-subtle">On {d.live} active {d.live === 1 ? "card" : "cards"}. This is money you owe in products.</Text></div>}
      </Container>}
      <List<GiftCard> title="Gift cards" about="Open a card to see what it was used for." path="/admin/gift-cards" name="cards" search="Code, name, email or order" states={[["active", "Active"], ["stopped", "Stopped or expired"], ["all", "All"]]} actions={<Make emails={!!d?.emails} />}
        empty={(f) => <Empty icon={CreditCard} title={f ? "No gift cards match" : "No gift cards here"} text={f ? "Try the whole code or another name." : "Cards that customers buy appear here once they have paid."} />}>
        {(k) => { const s = cardLook(k); return <Link key={k.id} to={`/gift-cards/${k.id}`} className="etz-row"><div className="min-w-0 flex-1"><Text weight="plus" className="truncate">{k.to_name}</Text><Text size="small" className="text-ui-fg-subtle truncate">Ending {k.code.slice(-4)}, {k.order_number ? `order ${k.order_number}` : "made by you"}, {day(k.created_at)}</Text></div><div className="text-right"><Text weight="plus">{rupees(k.left)}</Text><Text size="small" className="text-ui-fg-subtle">of {rupees(k.amount)}</Text></div><StatusBadge color={s.color}>{s.label}</StatusBadge><ChevronRightMini className="text-ui-fg-muted max-sm:hidden" /></Link> }}
      </List>
    </div>
  )
}
export const config = defineRouteConfig({ label: "Gift cards", icon: CreditCard, rank: 6.6 })
export default GiftCardsPage
