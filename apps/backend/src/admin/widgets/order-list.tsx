import { defineWidgetConfig } from "@medusajs/admin-sdk"
import { ChevronRightMini, Photo, ShoppingCart } from "@medusajs/icons"
import { Button, StatusBadge, Text } from "@medusajs/ui"
import { Link } from "react-router-dom"
import { Empty } from "../lib/empty"
import { List } from "../lib/list"
import { PAYMENT, SHIPPING, useOverview } from "../lib/overview"
import { rupees, when } from "../lib/quotes"
import { SimpleList } from "../lib/simple-list"

type Row = { id: string; number: number; created_at: string; total: number; test: boolean; payment: string; state: string; customer: string; city: string; items: { id: string; title: string; thumbnail: string | null; quantity: number }[] }
const OrderList = () => {
  const { data } = useOverview()
  return <SimpleList name="orders">{(toTable) => (
    <List<Row> title="Orders" about="Open an order to pack it, ship it or contact the customer" path="/admin/shop-orders" name="orders" search="Order number, name, email or mobile" waiting={data?.to_ship} waitingOn="to_ship"
      states={[["all", "All"], ["to_ship", "To ship"], ["shipped", "On the way"], ["delivered", "Delivered"], ["canceled", "Cancelled"]]} actions={<>{toTable}<Button size="small" variant="secondary" asChild><Link to="/orders/export">Export</Link></Button></>}
      empty={(f) => <Empty icon={ShoppingCart} title={f ? "No orders match" : "No orders here"} text={f ? "Try an order number, name or email, or open All." : "Orders from your website appear here. Test orders show only under All."} />}>
      {(o) => {
        const ship = SHIPPING[o.state] ?? SHIPPING.not_fulfilled, pay = PAYMENT[o.payment], n = o.items.reduce((s, i) => s + i.quantity, 0)
        return (
          <Link key={o.id} to={`/orders/${o.id}`} className="etz-row etz-order">
            <div className="etz-who"><Text weight="plus" className="truncate">Order {o.number}, {o.customer}</Text><Text size="small" className="text-ui-fg-subtle">{when(o.created_at)}{o.city && `, ${o.city}`}</Text></div>
            <div className="etz-what"><span className="etz-thumbs">{o.items.slice(0, 3).map((i) => (i.thumbnail ? <img key={i.id} src={i.thumbnail} alt="" /> : <i key={i.id}><Photo /></i>))}</span><Text size="small" className="text-ui-fg-subtle line-clamp-2">{o.items.length === 1 ? `${n > 1 ? `${n} x ` : ""}${o.items[0].title}` : `${n} items`}</Text></div>
            <div className="etz-state">{o.test ? <StatusBadge color="purple">Test</StatusBadge> : pay && <StatusBadge color={pay.color}>{pay.label}</StatusBadge>}<StatusBadge color={ship.color}>{ship.label}</StatusBadge></div>
            <Text weight="plus" className="etz-sum">{rupees(o.total)}</Text><ChevronRightMini className="text-ui-fg-muted max-sm:hidden" />
          </Link>
        )
      }}
    </List>
  )}</SimpleList>
}

export const config = defineWidgetConfig({ zone: "order.list.before" })
export default OrderList
