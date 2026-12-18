import { defineWidgetConfig } from "@medusajs/admin-sdk"
import { Plus, Tag } from "@medusajs/icons"
import { Button, Text } from "@medusajs/ui"
import { Link } from "react-router-dom"
import { Empty } from "../lib/empty"
import { List } from "../lib/list"
import { cut, line, OnOff, type Sale, span, StateBadge } from "../lib/offers"
import { SimpleList } from "../lib/simple-list"

const SaleList = () => (
  <SimpleList name="sales">{(toTable) => (
    <List<Sale> title="Price lists" about="Sales and special prices. Your normal prices come back when one ends." path="/admin/shop-sales" name="sales" search="Name"
      states={[["all", "All"], ["live", "On now"], ["scheduled", "Starts later"], ["over", "Off or ended"]]}
      actions={<>{toTable}<Button size="small" asChild><Link to="/add-sale"><Plus />Start a sale</Link></Button></>}
      empty={(f) => <Empty icon={Tag} title={f ? "No price lists match" : "No sales here"} text={f ? "Try another word, or open All." : "Start a sale to lower many prices at once, such as 20% off all cables for a week."} />}>
      {(s) => (
        <div key={s.id} className="etz-row etz-offer">
          <div className="etz-who"><Link to={`/price-lists/${s.id}`} className="etz-name line-clamp-2">{s.title}</Link><Text size="small" className="text-ui-fg-subtle">{line([`${s.products} product${s.products === 1 ? "" : "s"}`, s.special && "Only for some customers", span(s)])}</Text></div>
          <div className="etz-state"><StateBadge state={s.state} /></div>
          <Text weight="plus" className="etz-used">{cut(s)}</Text>
          <OnOff id={s.id} name={s.title} kind="sale" state={s.state} />
        </div>
      )}
    </List>
  )}</SimpleList>
)

export const config = defineWidgetConfig({ zone: "price_list.list.before" })
export default SaleList
