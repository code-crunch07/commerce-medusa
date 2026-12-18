import { defineRouteConfig } from "@medusajs/admin-sdk"
import { Button, Container, Heading, Input, Text, toast } from "@medusajs/ui"
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query"
import { useState } from "react"
import { Link } from "react-router-dom"
import { Wait } from "../../../lib/empty"
import { Field, Part } from "../../../lib/fields"
import { Pick } from "../../../lib/offers"
import { rupees } from "../../../lib/quotes"
import { request } from "../../../lib/request"

type Option = { id: string; name: string; charge: number; free_over: number | null; simple: boolean }
type Kind = "above" | "paid" | "free"
const digits = (s: string) => s.replace(/[^\d.]/g, "")
const OptionForm = ({ o }: { o: Option }) => {
  const client = useQueryClient(), start = { name: o.name, kind: (!o.charge ? "free" : o.free_over != null ? "above" : "paid") as Kind, charge: o.charge ? String(o.charge) : "", over: o.free_over != null ? String(o.free_over) : "" }, [f, setF] = useState(start), [tried, setTried] = useState(false)
  const set = (x: Partial<typeof f>) => setF((s) => ({ ...s, ...x })), charge = f.kind === "free" ? 0 : Number(f.charge), over = f.kind === "above" ? Number(f.over) : null, bad = { name: !f.name.trim(), charge: f.kind !== "free" && !(charge > 0), over: f.kind === "above" && !(Number(f.over) > 0) }, changed = JSON.stringify(f) !== JSON.stringify(start)
  const save = useMutation({ mutationFn: () => request("/admin/delivery", { id: o.id, name: f.name, charge, free_over: over }), onSuccess: () => { for (const k of ["delivery", "settings-overview", "shipping_options", "stock_locations"]) client.invalidateQueries({ queryKey: [k] }); toast.success("Saved. The website updates within a minute.") }, onError: (e) => toast.error(e.message) })
  return (
    <form onSubmit={(e) => { e.preventDefault(); setTried(true); if (!Object.values(bad).some(Boolean)) save.mutate() }}>
      <Part title={o.name}>
        <Field id="d-name" label="Name at checkout" hint={tried && bad.name ? "Add a name." : undefined}><Input id="d-name" maxLength={60} aria-invalid={tried && bad.name} value={f.name} onChange={(e) => set({ name: e.target.value })} /></Field>
        <Pick label="Who pays for delivery" value={f.kind} options={[["above", "Free above an amount"], ["paid", "Same charge on every order"], ["free", "Always free"]]} onChange={(kind) => set({ kind })} />
        {f.kind !== "free" && <div className="grid gap-5 md:grid-cols-2"><Field id="d-charge" label="Delivery charge in rupees" hint={tried && bad.charge ? "Add the charge." : undefined}><Input id="d-charge" inputMode="decimal" autoComplete="off" maxLength={7} aria-invalid={tried && bad.charge} value={f.charge} onChange={(e) => set({ charge: digits(e.target.value) })} /></Field>
          {f.kind === "above" && <Field id="d-over" label="Free above this order total" hint={tried && bad.over ? "Add the order total." : "After any discount code."}><Input id="d-over" inputMode="decimal" autoComplete="off" maxLength={8} aria-invalid={tried && bad.over} value={f.over} onChange={(e) => set({ over: digits(e.target.value) })} /></Field>}</div>}
        <div className="etz-check"><Text weight="plus">Customers pay</Text><Text size="small">{f.kind === "free" ? "Nothing for delivery." : !(charge > 0) ? "Enter the charge to see it here." : over ? `${rupees(charge)} on orders up to ${rupees(over)}, and nothing above that.` : `${rupees(charge)} on every order.`}</Text></div>
        <div><Button type="submit" disabled={!changed} isLoading={save.isPending}>Save</Button></div>
      </Part>
    </form>
  )
}
const DeliveryPage = () => {
  const { data, error } = useQuery({ queryKey: ["delivery"], queryFn: () => request<{ options: Option[]; old_texts: { label: string; to: string }[] }>("/admin/delivery") })
  return (
    <div className="etz-add flex flex-col gap-4">
      <div className="px-1 pt-3"><Heading className="!text-[26px] !leading-8">Delivery</Heading><Text className="text-ui-fg-subtle">What customers pay for delivery. The cart, checkout and shipping page use these numbers.</Text></div>
      {error ? <Container><Text>{error.message}</Text></Container> : !data ? <Container className="p-0"><Wait /></Container> : <>
        {data.old_texts.length > 0 && <div className="etz-check"><Text weight="plus">Some of your own texts name a different amount</Text><Text size="small">Change them in {data.old_texts.map((x, i) => <span key={x.to}>{i > 0 && " and "}<Link to={x.to} className="text-ui-fg-interactive">{x.label}</Link></span>)}.</Text></div>}
        {data.options.map((o) => o.simple ? <OptionForm key={JSON.stringify(o)} o={o} /> : <Part key={o.id} title={o.name}><Text size="small">This one has its own price rules. Change it under <Link to="/settings/locations" className="text-ui-fg-interactive">Stock and delivery areas</Link>.</Text></Part>)}
        {!data.options.length && <Container><Text>There is no way to deliver yet, so customers cannot check out. Add one under <Link to="/settings/locations" className="text-ui-fg-interactive">Stock and delivery areas</Link>.</Text></Container>}
      </>}
    </div>
  )
}

export const config = defineRouteConfig({ label: "Delivery", rank: 2 })
export const handle = { breadcrumb: () => "Delivery" }
export default DeliveryPage
