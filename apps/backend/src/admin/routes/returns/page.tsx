import { defineRouteConfig } from "@medusajs/admin-sdk"
import { ArrowUturnLeft, ChevronRightMini, Photo } from "@medusajs/icons"
import { StatusBadge, Text } from "@medusajs/ui"
import { Link } from "react-router-dom"
import { Empty } from "../../lib/empty"
import { List } from "../../lib/list"
import { useCounts } from "../../lib/overview"
import { ago, type Req, RETURN } from "../../lib/returns"

const ReturnsPage = () => {
  const { data } = useCounts()
  return (
    <List<Req> waiting={data?.returns} title="Returns" about="Customers ask from their account, within 7 days of delivery." path="/admin/return-requests" name="requests" search="Order, name or email" states={[["new", "New"], ["approved", "Waiting for the item"], ["done", "Complete"], ["declined", "Declined"]]}
      empty={(f) => <Empty icon={ArrowUturnLeft} title={f ? "No returns match" : "No returns here"} text={f ? "Try another word, or open All." : "Requests from customer accounts appear here."} />}>
      {(r) => {
        const n = r.items.reduce((s, i) => s + i.qty, 0)
        return (
          <Link key={r.id} to={`/returns/${r.id}`} className="etz-row etz-return">
            <span className="etz-thumbs">{r.photos?.length ? r.photos.map((p, i) => <img key={i} src={p} alt="" loading="lazy" />) : <i><Photo /></i>}</span>
            <div className="etz-who"><Text weight="plus">{r.kind === "refund" ? "Refund" : "Replacement"}: {r.reason}</Text><Text size="small" className="text-ui-fg-subtle truncate">{r.items[0]?.name}{r.items.length > 1 ? ` and ${r.items.length - 1} more` : n > 1 ? `, ${n} pieces` : ""}</Text></div>
            <div className="etz-when"><Text size="small" className="truncate">{r.name}</Text><Text size="small" className="text-ui-fg-subtle">Order {r.order_number}, {ago(r.created_at).toLowerCase()}</Text></div>
            <div className="etz-state"><StatusBadge color={RETURN[r.status].color}>{RETURN[r.status].label}</StatusBadge></div>
            <ChevronRightMini className="text-ui-fg-muted max-sm:hidden" />
          </Link>
        )
      }}
    </List>
  )
}
export const config = defineRouteConfig({ label: "Returns", icon: ArrowUturnLeft, rank: 5 })
export default ReturnsPage
