import { shopName } from "../../../lib/brand"
import { Button, Container, Heading, Label, Select, StatusBadge, Table, Text, Textarea, toast } from "@medusajs/ui"
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query"
import { useEffect, useState } from "react"
import { Link, useParams } from "react-router-dom"
import { COUNTS } from "../../../lib/overview"
import { api, rupees, STATUS, when, type Quote, type QuoteStatus } from "../../../lib/quotes"

const QuotePage = () => {
  const { id } = useParams(), client = useQueryClient(), [note, setNote] = useState("")
  const { data, error } = useQuery({ queryKey: ["quote", id], queryFn: () => api<{ quote: Quote }>(`/${id}`) }), q = data?.quote
  useEffect(() => { setNote(q?.note ?? "") }, [q?.id, q?.note])
  const save = useMutation({
    mutationFn: (b: { status?: QuoteStatus; note?: string }) => api<{ quote: Quote }>(`/${id}`, b),
    onSuccess: (r) => { client.setQueryData(["quote", id], r); client.invalidateQueries({ queryKey: ["quotes"] }); client.invalidateQueries({ queryKey: COUNTS }); toast.success("Saved") },
    onError: (e) => toast.error(e.message),
  })
  if (error) return <Container><Text>{error.message}</Text></Container>
  if (!q) return <Container><Text className="text-ui-fg-subtle">Loading…</Text></Container>
  const total = q.items.reduce((s, i) => s + (i.price ?? 0) * i.quantity, 0)
  const mail = `mailto:${encodeURIComponent(q.email)}?subject=${encodeURIComponent(`Your ${shopName()} quote request ${q.number}`)}`
  const wa = `https://wa.me/91${q.phone}?text=${encodeURIComponent(`Hello, this is ${shopName()} about your quote request ${q.number}.`)}`
  const facts: [string, string][] = [["Name", q.name], ["Company", q.company], ["Email", q.email], ["Mobile", `+91 ${q.phone}`], ["Delivery pincode", q.pincode], ["GSTIN", q.gstin || "Not given"]]
  return (
    <div className="flex flex-col gap-3">
      <Link to="/quotes" className="text-ui-fg-interactive txt-small">All quotes</Link>
      <Container className="divide-y p-0">
        <div className="flex flex-wrap items-center justify-between gap-3 px-6 py-4">
          <div>
            <div className="flex items-center gap-3"><Heading>Quote request {q.number}</Heading><StatusBadge color={STATUS[q.status].color}>{STATUS[q.status].label}</StatusBadge></div>
            <Text size="small" className="text-ui-fg-subtle">Received {when(q.created_at)}</Text>
          </div>
          <div className="flex gap-2">
            <Button size="small" variant="secondary" asChild><a href={mail}>Reply by email</a></Button>
            <Button size="small" variant="secondary" asChild><a href={wa} target="_blank" rel="noopener noreferrer">WhatsApp</a></Button>
          </div>
        </div>
        <dl className="grid grid-cols-1 gap-4 px-6 py-4 sm:grid-cols-2 lg:grid-cols-3">
          {facts.map(([k, v]) => <div key={k}><dt className="txt-small text-ui-fg-subtle">{k}</dt><dd className="txt-small-plus break-words">{v}</dd></div>)}
        </dl>
        {q.message && <div className="px-6 py-4"><Text size="small" className="text-ui-fg-subtle">Message</Text><Text className="whitespace-pre-wrap break-words">{q.message}</Text></div>}
      </Container>
      {q.items.length > 0 && (
        <Container className="divide-y p-0">
          <div className="px-6 py-4"><Heading level="h2">Products</Heading></div>
          <div className="overflow-x-auto">
            <Table>
              <Table.Header><Table.Row>{["Product", "SKU", "Quantity", "Online price", "At online price"].map((h) => <Table.HeaderCell key={h}>{h}</Table.HeaderCell>)}</Table.Row></Table.Header>
              <Table.Body>
                {q.items.map((i) => (
                  <Table.Row key={i.variant_id}>
                    <Table.Cell><Link className="text-ui-fg-interactive" to={`/products/${i.product_id}`}>{i.title}</Link>{i.option && <span className="text-ui-fg-subtle block">{i.option}</span>}</Table.Cell>
                    <Table.Cell>{i.sku || "None"}</Table.Cell>
                    <Table.Cell>{i.quantity.toLocaleString("en-IN")}</Table.Cell>
                    <Table.Cell>{i.price == null ? "Not set" : rupees(i.price)}</Table.Cell>
                    <Table.Cell>{i.price == null ? "Not set" : rupees(i.price * i.quantity)}</Table.Cell>
                  </Table.Row>
                ))}
              </Table.Body>
            </Table>
          </div>
          <div className="flex justify-between px-6 py-4"><Text size="small" className="text-ui-fg-subtle">Total at the online price on the day of the request</Text><Text weight="plus">{rupees(total)}</Text></div>
        </Container>
      )}
      <Container className="flex flex-col gap-4">
        <Heading level="h2">Follow up</Heading>
        <div className="max-w-xs">
          <Label size="small" htmlFor="quote-status">Status</Label>
          <Select value={q.status} disabled={save.isPending} onValueChange={(v) => save.mutate({ status: v as QuoteStatus })}>
            <Select.Trigger id="quote-status"><Select.Value /></Select.Trigger>
            <Select.Content>{(Object.keys(STATUS) as QuoteStatus[]).map((s) => <Select.Item key={s} value={s}>{STATUS[s].label}</Select.Item>)}</Select.Content>
          </Select>
        </div>
        <div>
          <Label size="small" htmlFor="quote-note">Private note</Label>
          <Textarea id="quote-note" rows={4} maxLength={5000} value={note} onChange={(e) => setNote(e.target.value)} placeholder="For example, the price you offered. Customers never see this." />
        </div>
        <Button size="small" className="self-start" disabled={note === (q.note ?? "") || save.isPending} onClick={() => save.mutate({ note })}>Save note</Button>
      </Container>
    </div>
  )
}

export default QuotePage
