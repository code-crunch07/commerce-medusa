import { defineRouteConfig } from "@medusajs/admin-sdk"
import { ChevronRightMini, Gift } from "@medusajs/icons"
import { Button, Container, StatusBadge, Text } from "@medusajs/ui"
import { useQuery } from "@tanstack/react-query"
import { Link } from "react-router-dom"
import { Empty } from "../../lib/empty"
import { List } from "../../lib/list"
import { type Rules, whole } from "../../lib/points"
import { request } from "../../lib/request"

type Row = { id: string; points: number; name: string; email: string }
const RewardsPage = () => {
  const { data: d } = useQuery({ queryKey: ["points", "top"], queryFn: () => request<{ rules: Rules | null; held: number; given: number; used: number }>("/admin/points") }), r = d?.rules
  return (
    <div className="flex flex-col gap-3">
      {d && <Container className="p-0">
        <div className="flex flex-wrap items-center justify-between gap-3 px-6 py-4">
          <div className="min-w-0"><div className="flex flex-wrap items-center gap-2"><Text weight="plus">Reward points</Text><StatusBadge color={r ? "green" : "grey"}>{r ? "On" : "Off"}</StatusBadge></div>
            <Text size="small" className="text-ui-fg-subtle">{r ? `${r.rate} point${r.rate === 1 ? "" : "s"} for every ₹100. Used from ${r.min} points, for up to ${r.share}% of an order.` : "Customers earn points on orders and use them as a discount. Choose how many, then switch it on."}</Text></div>
          <Button size="small" variant={r ? "secondary" : "primary"} asChild><Link to="/integrations?open=points">{r ? "Change" : "Set up points"}</Link></Button>
        </div>
        {(r || d.given > 0) && <dl className="etz-facts etz-three border-t">{([["Customers hold", d.held, `Worth ₹${whole(Math.max(0, d.held))} in discounts`], ["Given so far", d.given, "Earned and added by you"], ["Used so far", d.used, "Without cancelled orders"]] as const).map(([k, v, t]) => <div key={k}><dt>{k}</dt><dd>{whole(v)}</dd><Text size="small" className="text-ui-fg-subtle">{t}</Text></div>)}</dl>}
      </Container>}
      <List<Row> title="Customers with points" about="Open a customer to see the history, or to add points." path="/admin/points" name="points" search="Name or email" states={[["all", "All"], ["ready", "Enough to use"]]}
        empty={(f) => <Empty icon={Gift} title={f ? "No customers match" : "No points yet"} text={f ? "Try another name or email." : "Points are added 7 days after an order is delivered."} />}>
        {(c) => <Link key={c.id} to={`/customers/${c.id}`} className="etz-row etz-customer"><span className="etz-face" aria-hidden="true">{(c.name || c.email)[0].toUpperCase()}</span><div className="etz-who"><Text weight="plus" className="truncate">{c.name || c.email}</Text>{c.name && <Text size="small" className="text-ui-fg-subtle truncate">{c.email}</Text>}</div><Text weight="plus" className="etz-sum">{whole(c.points)}</Text><ChevronRightMini className="text-ui-fg-muted max-sm:hidden" /></Link>}
      </List>
    </div>
  )
}
export const config = defineRouteConfig({ label: "Rewards", icon: Gift, rank: 6.5 })
export default RewardsPage
