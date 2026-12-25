import { defineRouteConfig } from "@medusajs/admin-sdk"
import { ArrowUpRightOnBox, Buildings, ChartBar, ChatBubbleLeftRight, CursorArrowRays, CreditCard, DocumentText, Envelope, Facebook, EyeSlash, Gift, Google, Phone, Puzzle, ShoppingBag, ShoppingCart, Sparkles, Star, Tag, TruckFast } from "@medusajs/icons"
import { Button, Container, Copy, Drawer, Heading, Input, Select, StatusBadge, Switch, Text, toast, usePrompt } from "@medusajs/ui"
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query"
import { useEffect, useState } from "react"
import { useSearchParams } from "react-router-dom"
import { Wait } from "../../lib/empty"
import { Field } from "../../lib/fields"
import { request } from "../../lib/request"

type F = { key: string; label: string; secret: boolean; hint: string; optional: boolean; options: string[] | null; value: string; has: boolean }
type I = { key: string; name: string; group: string; about: string; help: { label: string; url: string } | null; steps: string[]; test: boolean; enabled: boolean; saved: boolean; broken: boolean; from_env: boolean; address: string | null; verify: string | null; fields: F[]; mode: string | null }
const ICONS: Record<string, typeof Puzzle> = { razorpay: CreditCard, shiprocket: TruckFast, invoice: DocumentText, brevo: Envelope, reminders: ShoppingCart, low_stock: Buildings, review_request: Star, price_drop: Tag, merchant: ShoppingBag, noindex: EyeSlash, points: Gift, google: Google, msg91: Phone, ga4: ChartBar, clarity: CursorArrowRays, meta: Facebook, claude: Sparkles, assistant: ChatBubbleLeftRight, whatsapp: ChatBubbleLeftRight, ring: Sparkles }
const KEY = ["integrations"], GROUPS = ["Payments and orders", "Customers", "Messages", "Login", "Marketing", "AI", "Jewellery"]
/** Emails that are on from the start and wait until Brevo is connected. */
const MAILS = ["low_stock", "review_request", "price_drop"]
const state = (i: I, brevo: boolean): { label: string; color: "green" | "orange" | "grey" | "red" } => i.broken ? { label: "Enter keys again", color: "red" } : i.enabled && MAILS.includes(i.key) && !brevo ? { label: "Waits for Brevo", color: "orange" } : i.enabled ? { label: i.mode === "Test mode" ? "On, test mode" : "On", color: i.mode === "Test mode" ? "orange" : "green" } : { label: i.saved ? "Off" : "Not connected", color: "grey" }

const Form = ({ i, close }: { i: I; close: () => void }) => {
  const client = useQueryClient(), ask = usePrompt()
  const [v, setV] = useState<Record<string, string>>(Object.fromEntries(i.fields.map((f) => [f.key, f.value]))), [on, setOn] = useState(i.enabled || !i.saved)
  const done = () => { client.invalidateQueries({ queryKey: KEY }); client.invalidateQueries({ queryKey: ["overview"] }); for (const k of ["write-product", "points", "reorder", "stock", "products"]) client.invalidateQueries({ queryKey: [k] }) }
  const test = () => request<{ message: string }>(`/admin/integrations/${i.key}/test`, {})
  const save = useMutation({
    mutationFn: async () => {
      await request(`/admin/integrations/${i.key}`, { enabled: on, values: v }); done()
      return i.test && on ? test().then((r) => r.message, (e: Error) => { throw new Error(`Saved, but the check failed. ${e.message}`) }) : "Saved"
    },
    onSuccess: (m) => { toast.success(m); close() }, onError: (e) => toast.error(e.message),
  })
  const remove = useMutation({ mutationFn: () => request(`/admin/integrations/${i.key}`, undefined, "DELETE"), onSuccess: () => { done(); toast.success(`${i.name} removed`); close() }, onError: (e) => toast.error(e.message) })
  return (
    <form className="flex flex-1 flex-col overflow-hidden" onSubmit={(e) => { e.preventDefault(); save.mutate() }}>
      <Drawer.Body className="flex flex-1 flex-col gap-6 overflow-y-auto">
        {i.steps.length > 0 && <ol className="flex list-decimal flex-col gap-1 pl-4">{i.steps.map((s) => <li key={s} className="txt-small text-ui-fg-subtle">{s}</li>)}</ol>}
        {i.help && <a className="txt-small-plus text-ui-fg-interactive flex items-center gap-1" href={i.help.url} target="_blank" rel="noopener noreferrer">{i.help.label}<ArrowUpRightOnBox /></a>}
        {i.address && <div className="bg-ui-bg-subtle flex items-center justify-between gap-2 border p-3"><Text size="small" className="min-w-0 break-all">{i.address}</Text><Copy content={i.address} aria-label="Copy address" /></div>}
        {i.verify && <div className="bg-ui-bg-subtle flex items-center justify-between gap-2 border p-3"><Text size="small" className="min-w-0 break-all">Verify token: {i.verify}</Text><Copy content={i.verify} aria-label="Copy verify token" /></div>}
        {i.fields.map((f) => (
          <Field key={f.key} id={`i-${f.key}`} label={f.optional ? `${f.label} (optional)` : f.label} hint={f.hint || undefined}>
            {f.options ? (
              <Select value={v[f.key]} onValueChange={(x) => setV({ ...v, [f.key]: x })}>
                <Select.Trigger id={`i-${f.key}`}><Select.Value /></Select.Trigger>
                <Select.Content>{f.options.map((o) => <Select.Item key={o} value={o}>{i.key !== "reminders" ? o : o === "1" ? "1 hour" : `${o} hours`}</Select.Item>)}</Select.Content>
              </Select>
            ) : <Input id={`i-${f.key}`} type={f.secret ? "password" : "text"} autoComplete={f.secret ? "new-password" : "off"} spellCheck={false} value={v[f.key]} placeholder={f.secret && f.has ? "Saved. Type here only to replace it." : undefined} onChange={(e) => setV({ ...v, [f.key]: e.target.value })} />}
          </Field>
        ))}
        <div className="flex items-center justify-between gap-4 border-t pt-4"><label htmlFor="i-on"><Text size="small" weight="plus">{i.key === "claude" ? "Use Claude in this shop" : i.key === "whatsapp" ? "Answer customers on WhatsApp" : MAILS.includes(i.key) ? "Send this email" : i.key === "points" ? "Customers can earn and use points" : i.key === "noindex" ? "Hide the website from search engines" : "Use on the website"}</Text><Text size="small" className="text-ui-fg-subtle">{i.key === "razorpay" ? "When this is off, checkout only places test orders." : "You can switch it off and keep the details."}</Text></label><Switch id="i-on" checked={on} onCheckedChange={setOn} /></div>
      </Drawer.Body>
      <Drawer.Footer className="flex-wrap">
        {i.saved && !MAILS.includes(i.key) && i.key !== "points" && <Button type="button" variant="transparent" className="mr-auto" disabled={remove.isPending} onClick={async () => { if (await ask({ title: `Remove ${i.name}?`, description: i.key === "razorpay" ? "The saved keys are deleted and checkout goes back to test orders. Refunds for past orders stop working here until you add the keys again." : "The saved details are deleted. You can add them again later.", confirmText: "Remove", cancelText: "Keep" })) remove.mutate() }}>Remove</Button>}
        <Drawer.Close asChild><Button type="button" variant="secondary">Cancel</Button></Drawer.Close>
        <Button type="submit" isLoading={save.isPending}>{i.test && on ? "Save and check" : "Save"}</Button>
      </Drawer.Footer>
    </form>
  )
}

const IntegrationsPage = () => {
  const { data, error } = useQuery({ queryKey: KEY, queryFn: () => request<{ integrations: I[] }>("/admin/integrations") }), [open, setOpen] = useState<I | null>(null), [url, setUrl] = useSearchParams(), want = url.get("open")
  // A link from another page opens one service straight away.
  useEffect(() => { const i = want && data?.integrations.find((x) => x.key === want); if (i) { setOpen(i); setUrl({}, { replace: true }) } }, [want, data])
  const n = data?.integrations.filter((i) => i.enabled).length ?? 0
  return (
    <div className="flex flex-col gap-3">
      <Container><Heading>Integrations</Heading><Text size="small" className="text-ui-fg-subtle">Connect payments, email, courier, login and marketing services. Keys are stored encrypted and are never shown again.</Text>
        {data && <div className="etz-prog mt-4"><Text size="small" weight="plus">{n} of {data.integrations.length} switched on</Text><i aria-hidden="true"><b style={{ width: `${(n / data.integrations.length) * 100}%` }} /></i></div>}</Container>
      {error ? <Container><Text>{error.message}</Text></Container> : !data ? <Container><Wait /></Container> : GROUPS.map((g) => (
        <section key={g} className="pt-3" aria-label={g}>
          <Heading level="h2" className="px-1 pb-3">{g}</Heading><div className="grid gap-3 md:grid-cols-2 xl:grid-cols-3">
          {data.integrations.filter((i) => i.group === g).map((i) => { const s = state(i, data.integrations.some((x) => x.key === "brevo" && x.enabled)), Icon = ICONS[i.key] ?? Puzzle; return (
            <Container key={i.key} className="flex flex-col gap-4 p-5">
              <div className="flex items-start justify-between"><span className="etz-empty !mb-0"><Icon /></span><StatusBadge color={s.color}>{s.label}</StatusBadge></div>
              <div className="min-w-0 flex-1"><Text weight="plus">{i.name}</Text><Text size="small" className="text-ui-fg-subtle">{i.about}</Text>{i.from_env && <Text size="small" className="text-ui-fg-subtle">Using the keys in the server's .env file. Saving here replaces them.</Text>}</div>
              <Button size="small" className="self-start" variant={i.saved || i.enabled ? "secondary" : "primary"} aria-label={`${i.saved || i.enabled ? "Manage" : "Connect"} ${i.name}`} onClick={() => setOpen(i)}>{i.saved || i.enabled ? "Manage" : "Connect"}</Button>
            </Container>
          ) })}
        </div></section>
      ))}
      <Drawer open={!!open} onOpenChange={(x) => !x && setOpen(null)}>
        <Drawer.Content>
          <Drawer.Header><Drawer.Title>{open?.name}</Drawer.Title><Drawer.Description>{open?.about}</Drawer.Description></Drawer.Header>
          {open && <Form key={open.key} i={open} close={() => setOpen(null)} />}
        </Drawer.Content>
      </Drawer>
    </div>
  )
}

export const config = defineRouteConfig({ label: "Integrations", icon: Puzzle, rank: 11 })
export default IntegrationsPage
