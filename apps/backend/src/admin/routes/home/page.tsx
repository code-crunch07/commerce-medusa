import { defineRouteConfig } from "@medusajs/admin-sdk"
import { ArrowUturnLeft, BuildingStorefront, Buildings, Calendar, ChatBubbleLeftRight, CheckCircleSolid, ChevronRightMini, DocumentText, House, ListBullet, Phone, Photo, Plus, Puzzle, ShoppingCart, Star, Tag } from "@medusajs/icons"
import { Button, Container, Heading, StatusBadge, Text } from "@medusajs/ui"
import { Link } from "react-router-dom"
import { Empty, Wait } from "../../lib/empty"
import { type Overview, SHIPPING, useOverview } from "../../lib/overview"
import { rupees, when } from "../../lib/quotes"
import { SalesChart } from "../../lib/sales-chart"

const JOBS: { key: "to_ship" | "returns" | "visits" | "quotes" | "messages" | "reviews" | "sold_out"; title: string; to: string; icon: typeof House }[] = [
  { key: "to_ship", title: "Orders to ship", to: "/orders?tab=to_ship", icon: ShoppingCart }, { key: "returns", title: "Return requests", to: "/returns", icon: ArrowUturnLeft }, { key: "visits", title: "New visits", to: "/visits", icon: Calendar }, { key: "quotes", title: "New quotes", to: "/quotes", icon: DocumentText },
  { key: "messages", title: "Open messages", to: "/messages", icon: ChatBubbleLeftRight }, { key: "reviews", title: "Reviews to check", to: "/reviews", icon: Star }, { key: "sold_out", title: "Products with sold-out options", to: "/products?tab=sold_out", icon: Buildings },
]
const SITE = [{ to: "/homepage", icon: BuildingStorefront, title: "Homepage" }, { to: "/slides", icon: Photo, title: "Slides" }, { to: "/menus", icon: ListBullet, title: "Menus" }, { to: "/store-details", icon: Phone, title: "Contact and offer" }, { to: "/promotions", icon: Tag, title: "Offer codes" }, { to: "/integrations", icon: Puzzle, title: "Integrations" }]
const hello = () => { const h = new Date().getHours(); return h < 12 ? "Good morning" : h < 17 ? "Good afternoon" : "Good evening" }
const setup = (d: Overview) => [
  { done: d.payments, title: "Take online payments", text: "Orders are tests until Razorpay is connected.", to: "/integrations" },
  { done: d.emails, title: "Send customer emails", text: "Order and shipping emails need Brevo.", to: "/integrations" },
  { done: d.courier, title: "Check real pincodes", text: "Delivery areas come from Shiprocket.", to: "/integrations" },
  { done: d.invoices, title: "Offer GST invoices", text: "Add your business details.", to: "/integrations" },
  { done: !d.no_photo.length, title: "Give every product a photo", text: d.no_photo.length === 1 ? d.no_photo[0].title : `${d.no_photo.length} products have none.`, to: d.no_photo.length === 1 ? `/products/${d.no_photo[0].id}` : "/products?tab=no_photo" },
]
/** Compared with the 30 days before, only when there is something to compare with. */
const change = ({ total, before }: Overview["sales"]) => { if (!before) return null; const p = Math.round(((total - before) / before) * 100); return p ? `${Math.abs(p)}% ${p > 0 ? "more" : "less"} than the 30 days before` : "Same as the 30 days before" }

const HomePage = () => {
  const { data: d, error } = useOverview()
  if (error) return <Container><Text>{error.message}</Text></Container>
  if (!d) return <Container className="p-0"><Wait rows={8} /></Container>
  const steps = setup(d), left = steps.filter((s) => !s.done), busy = JOBS.filter((j) => d[j.key]), up = change(d.sales)
  return (
    <div className="flex flex-col gap-4">
      <div className="flex flex-wrap items-end justify-between gap-3 px-1 pt-3">
        <div><Heading className="!text-[26px] !leading-8">{hello()}{d.name && `, ${d.name}`}</Heading><Text className="text-ui-fg-subtle">{new Date().toLocaleDateString("en-IN", { weekday: "long", day: "numeric", month: "long" })}</Text></div>
        <div className="flex gap-2"><Button variant="secondary" asChild><Link to="/add-offer">Create offer code</Link></Button><Button asChild><Link to="/add-product"><Plus />Add product</Link></Button></div>
      </div>
      <div className="grid grid-cols-1 gap-4 xl:grid-cols-3">
        <Container className="flex flex-col p-6 max-sm:p-4 xl:col-span-2">
          <div className="flex items-center justify-between gap-3"><Heading level="h2">Sales, last 30 days</Heading><Link to="/reports" className="text-ui-fg-interactive txt-small-plus">All reports</Link></div>
          <div className="mb-5 mt-1 flex flex-wrap items-baseline gap-x-4"><p className="etz-sales">{rupees(d.sales.total)}</p><Text size="small" className="text-ui-fg-subtle">{d.sales.orders} order{d.sales.orders === 1 ? "" : "s"}{up && `. ${up}`}{d.sales.tests ? `. ${d.sales.tests} test order${d.sales.tests === 1 ? "" : "s"} not counted` : ""}</Text></div>
          <SalesChart days={d.sales.days} />
        </Container>
        <Container className="p-0">
          <div className="border-b px-6 py-4"><Heading level="h2">Needs your attention</Heading></div>
          {!busy.length ? <Empty icon={CheckCircleSolid} title="All caught up" text="New orders, quotes and messages appear here." /> : busy.map(({ key, title, to, icon: Icon }) => <Link key={key} to={to} className="etz-row"><Icon className="text-ui-fg-subtle" /><Text weight="plus" className="flex-1">{title}</Text><b className="etz-count">{d[key].toLocaleString("en-IN")}</b><ChevronRightMini className="text-ui-fg-muted" /></Link>)}
        </Container>
      </div>
      <div className="grid grid-cols-1 items-start gap-4 xl:grid-cols-3">
        <div className="flex flex-col gap-4 xl:col-span-2">
        <Container className="p-0">
          <div className="flex items-center justify-between border-b px-6 py-4"><Heading level="h2">Latest orders</Heading><Link to="/orders" className="text-ui-fg-interactive txt-small-plus">All orders</Link></div>
          {!d.recent.length ? <Empty icon={ShoppingCart} title="No orders yet" text="New orders from your website appear here." /> : d.recent.map((o) => {
            const s = SHIPPING[o.state] ?? { label: o.state, color: "grey" as const }
            return (
              <Link key={o.id} to={`/orders/${o.id}`} className="etz-row flex-wrap">
                <div className="min-w-0 flex-1 max-sm:basis-full"><Text size="small" weight="plus" className="truncate">Order {o.number}{o.customer && `, ${o.customer}`}</Text><Text size="small" className="text-ui-fg-subtle">{when(o.created_at)}</Text></div>
                {o.test && <StatusBadge color="purple">Test</StatusBadge>}
                <StatusBadge color={s.color}>{s.label}</StatusBadge>
                <Text size="small" weight="plus" className="w-20 text-right tabular-nums max-sm:ml-auto">{rupees(o.total)}</Text>
              </Link>
            )
          })}
        </Container>
          {d.best.length > 0 && <Container className="p-0">
            <div className="border-b px-6 py-4"><Heading level="h2">Best sellers, last 30 days</Heading></div>
            {d.best.map((p) => <Link key={p.id} to={`/products/${p.id}`} className="etz-row">{p.thumbnail ? <img src={p.thumbnail} alt="" className="size-11 shrink-0 border bg-white object-contain" /> : <span className="etz-empty !mb-0 shrink-0"><Photo /></span>}<div className="min-w-0 flex-1"><Text weight="plus" className="line-clamp-2">{p.title}</Text><Text size="small" className="text-ui-fg-subtle">{p.quantity} sold</Text></div><Text weight="plus" className="tabular-nums">{rupees(p.total)}</Text></Link>)}
          </Container>}
        </div>
        <div className="flex flex-col gap-4">
          {left.length > 0 && <Container className="p-0">
            <div className="border-b px-6 py-4"><Heading level="h2">Finish setting up</Heading><div className="etz-prog mt-2"><Text size="small" className="text-ui-fg-subtle">{steps.length - left.length} of {steps.length} done</Text><i aria-hidden="true"><b style={{ width: `${((steps.length - left.length) / steps.length) * 100}%` }} /></i></div></div>
            {left.map((s) => <Link key={s.title} to={s.to} className="etz-row"><div className="min-w-0 flex-1"><Text weight="plus">{s.title}</Text><Text size="small" className="text-ui-fg-subtle">{s.text}</Text></div><ChevronRightMini className="text-ui-fg-muted" /></Link>)}
          </Container>}
        </div>
      </div>
      <section aria-label="Change your website"><Heading level="h2" className="px-1 pb-3 pt-2">Change your website</Heading>
        <div className="grid grid-cols-2 gap-3 md:grid-cols-3 xl:grid-cols-6">{SITE.map(({ to, icon: Icon, title }) => <Link key={to} to={to} className="etz-tile"><Icon />{title}</Link>)}</div></section>
    </div>
  )
}

export const config = defineRouteConfig({ label: "Home", icon: House, rank: 1 })
export default HomePage
