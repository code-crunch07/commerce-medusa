import { defineWidgetConfig } from "@medusajs/admin-sdk"
import { ChevronRightMini, Users } from "@medusajs/icons"
import { Button, StatusBadge, Text } from "@medusajs/ui"
import { Link } from "react-router-dom"
import { type Customer, day } from "../lib/customers"
import { Empty } from "../lib/empty"
import { List } from "../lib/list"
import { rupees } from "../lib/quotes"
import { SimpleList } from "../lib/simple-list"

const CustomerList = () => (
  <SimpleList name="customers">{(toTable) => (
    <List<Customer> title="Customers" about="Everyone who ordered, made an account or started a checkout" path="/admin/shop-customers" name="customers" search="Name, email or mobile"
      states={[["all", "All"], ["repeat", "Ordered again"], ["account", "With account"], ["guest", "Guests"]]} actions={<>{toTable}<Button size="small" variant="secondary" asChild><Link to="/customers/create">Add customer</Link></Button></>}
      empty={(f) => <Empty icon={Users} title={f ? "No customers match" : "No customers here"} text={f ? "Try another name or email, or open All." : "Customers appear here after their first order or when they make an account."} />}>
      {(c) => (
        <Link key={c.id} to={`/customers/${c.id}`} className="etz-row etz-customer">
          <span className="etz-face" aria-hidden="true">{(c.name || c.email || "?")[0].toUpperCase()}</span>
          <div className="etz-who"><Text weight="plus" className="truncate">{c.name || c.email}</Text><Text size="small" className="text-ui-fg-subtle truncate">{[c.name && c.email, c.company, c.city].filter(Boolean).join(", ") || "No name yet"}</Text></div>
          <div className="etz-state"><StatusBadge color={c.account ? "blue" : "grey"}>{c.account ? "Account" : "Guest"}</StatusBadge></div>
          <div className="etz-when"><Text size="small">{c.orders ? `${c.orders} order${c.orders === 1 ? "" : "s"}` : "No orders yet"}</Text><Text size="small" className="text-ui-fg-subtle">{c.last ? `Last on ${day(c.last)}` : `${c.account ? "Joined" : "First seen"} ${day(c.since)}`}</Text></div>
          <Text weight="plus" className="etz-sum">{c.spent ? rupees(c.spent) : ""}</Text><ChevronRightMini className="text-ui-fg-muted max-sm:hidden" />
        </Link>
      )}
    </List>
  )}</SimpleList>
)

export const config = defineWidgetConfig({ zone: "customer.list.before" })
export default CustomerList
