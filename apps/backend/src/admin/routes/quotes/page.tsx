import { defineRouteConfig } from "@medusajs/admin-sdk"
import { ChevronRightMini, DocumentText } from "@medusajs/icons"
import { StatusBadge, Text } from "@medusajs/ui"
import { Link } from "react-router-dom"
import { Empty } from "../../lib/empty"
import { List } from "../../lib/list"
import { useCounts } from "../../lib/overview"
import { STATUS, when, type Quote, type QuoteStatus } from "../../lib/quotes"

const QuotesPage = () => {
  const { data } = useCounts()
  return <List<Quote> waiting={data?.quotes} title="Quotes" about="Requests from the business orders page" path="/admin/quotes" name="quotes" search="Name, company, email or mobile" states={(Object.keys(STATUS) as QuoteStatus[]).map((s) => [s, STATUS[s].label])}
    empty={(f) => <Empty icon={DocumentText} title={f ? "No quotes match" : "No quotes here"} text={f ? "Try another name, or open All." : "Requests from your business orders page appear here."} />}>
    {(x) => (
      <Link key={x.id} to={`/quotes/${x.id}`} className="etz-row flex-wrap">
        <div className="min-w-0 flex-1 basis-56"><Text weight="plus" className="truncate">{x.company}</Text><Text size="small" className="text-ui-fg-subtle truncate">{x.name}, {x.items.length ? `${x.items.length} product${x.items.length === 1 ? "" : "s"}` : "message only"}</Text></div>
        <Text size="small" className="text-ui-fg-subtle">Quote {x.number}, {when(x.created_at)}</Text>
        <StatusBadge color={STATUS[x.status].color}>{STATUS[x.status].label}</StatusBadge><ChevronRightMini className="text-ui-fg-muted" />
      </Link>
    )}
  </List>
}

export const config = defineRouteConfig({ label: "Quotes", icon: DocumentText, rank: 2 })
export default QuotesPage
