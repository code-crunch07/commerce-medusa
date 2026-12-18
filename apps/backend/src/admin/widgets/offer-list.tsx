import { defineWidgetConfig } from "@medusajs/admin-sdk"
import { Plus, ReceiptPercent } from "@medusajs/icons"
import { Button, Copy, Text } from "@medusajs/ui"
import { Link } from "react-router-dom"
import { Empty } from "../lib/empty"
import { List } from "../lib/list"
import { type Offer, line, OnOff, span, StateBadge } from "../lib/offers"
import { rupees } from "../lib/quotes"
import { SimpleList } from "../lib/simple-list"

const OfferList = () => (
  <SimpleList name="offers">{(toTable) => (
    <List<Offer> title="Promotions" about="Discount codes customers type in the cart" path="/admin/shop-offers" name="offers" search="Code or product"
      states={[["all", "All"], ["live", "On now"], ["scheduled", "Starts later"], ["over", "Off or ended"]]}
      actions={<>{toTable}<Button size="small" asChild><Link to="/add-offer"><Plus />Add code</Link></Button></>}
      empty={(f) => <Empty icon={ReceiptPercent} title={f ? "No codes match" : "No codes here"} text={f ? "Try another word, or open All." : "Add a code to give customers a discount in the cart."} />}>
      {(o) => (
        <div key={o.id} className="etz-row etz-offer">
          <div className="etz-code"><Link to={`/promotions/${o.id}`}>{o.code}</Link><Copy content={o.code} aria-label={`Copy ${o.code}`} /></div>
          <div className="etz-who"><Text weight="plus" className="line-clamp-2">{[o.gives, o.where].filter(Boolean).join(" ")}</Text><Text size="small" className="text-ui-fg-subtle">{line([o.min && `On orders of ${rupees(o.min)} or more`, o.automatic && "Works without typing the code", o.special && "Has extra rules", o.campaign && `Part of ${o.campaign.name}`, span(o)])}</Text></div>
          <div className="etz-state"><StateBadge state={o.state} /></div>
          <Text size="small" className="etz-used">{o.limit ? `${o.used} of ${o.limit} used` : `Used ${o.used} time${o.used === 1 ? "" : "s"}`}</Text>
          <OnOff id={o.id} name={o.code} kind="offer" state={o.state} />
        </div>
      )}
    </List>
  )}</SimpleList>
)

export const config = defineWidgetConfig({ zone: "promotion.list.before" })
export default OfferList
