import { defineWidgetConfig } from "@medusajs/admin-sdk"
import { Bolt, Plus } from "@medusajs/icons"
import { Button, Text } from "@medusajs/ui"
import { Link } from "react-router-dom"
import { Budget } from "../lib/budget"
import { Empty } from "../lib/empty"
import { List } from "../lib/list"
import { type Campaign, line, span, StateBadge } from "../lib/offers"
import { SimpleList } from "../lib/simple-list"

const CampaignList = () => (
  <SimpleList name="campaigns">{(toTable) => (
    <List<Campaign> title="Campaigns" about="Groups of codes that share the same dates and budget" path="/admin/shop-campaigns" name="campaigns" search="Campaign or code"
      states={[["all", "All"], ["live", "On now"], ["scheduled", "Starts later"], ["over", "Ended"]]}
      actions={<>{toTable}<Button size="small" asChild><Link to="/add-campaign"><Plus />Add campaign</Link></Button></>}
      empty={(f) => <Empty icon={Bolt} title={f ? "No campaigns match" : "No campaigns here"} text={f ? "Try another word, or open All." : "Use a campaign for an event such as Diwali, so all its codes start and stop together. For a single code, add it under Promotions."} />}>
      {(c) => (
        <div key={c.id} className="etz-row etz-campaign">
          <div className="etz-who"><Link to={`/campaigns/${c.id}`} className="etz-name line-clamp-2">{c.name}</Link><Text size="small" className="text-ui-fg-subtle">{line([c.codes.length ? `${c.codes.slice(0, 3).map((o) => o.code).join(", ")}${c.codes.length > 3 ? ` and ${c.codes.length - 3} more` : ""}` : "No codes yet"])}</Text></div>
          <Text size="small" className="etz-when text-ui-fg-subtle">{span(c)}</Text>
          <div className="etz-state"><StateBadge state={c.state} /></div>
          <div className="etz-budget"><Budget of={c.budget} /></div>
        </div>
      )}
    </List>
  )}</SimpleList>
)

export const config = defineWidgetConfig({ zone: "campaign.list.before" })
export default CampaignList
