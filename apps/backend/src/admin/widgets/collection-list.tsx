import { defineWidgetConfig } from "@medusajs/admin-sdk"
import { ChevronRightMini, Photo, Plus, SquaresPlus } from "@medusajs/icons"
import { Button, StatusBadge, Text } from "@medusajs/ui"
import { Link } from "react-router-dom"
import { Empty } from "../lib/empty"
import { type Group, many } from "../lib/groups"
import { List } from "../lib/list"
import { SimpleList } from "../lib/simple-list"

const CollectionList = () => (
  <SimpleList name="collections" link="Full table">{(toTable) => (
    <List<Group> title="Collections" about="Groups you pick by hand, such as Work from home. Each has its own page." path="/admin/shop-collections" name="collections" search="Collection name" states={[["all", "All"], ["visible", "On the website"], ["hidden", "Hidden"]]}
      actions={<>{toTable}<Button size="small" asChild><Link to="/add-collection"><Plus />Add collection</Link></Button></>}
      empty={(f) => <Empty icon={SquaresPlus} title={f ? "No collections match" : "No collections here"} text={f ? "Try another word, or open All." : "Group products for a season, a room or a job, then link to the page from a banner, slide or menu."} />}>
      {(g) => (
        <Link key={g.id} to={`/collections/${g.id}`} className="etz-row etz-group">
          <span className="etz-thumbs">{g.photos.length ? g.photos.map((p, i) => <img key={i} src={p} alt="" loading="lazy" />) : <i><Photo /></i>}</span>
          <div className="etz-who"><Text weight="plus" className="line-clamp-2">{g.name}</Text><Text size="small" className="text-ui-fg-subtle truncate">{g.products ? many(g.products, "product") : "No products yet"}</Text></div>
          <StatusBadge color={g.visible ? "green" : "grey"}>{g.visible ? "On the website" : "Hidden"}</StatusBadge>
          <ChevronRightMini className="text-ui-fg-muted max-sm:hidden" />
        </Link>
      )}
    </List>
  )}</SimpleList>
)

export const config = defineWidgetConfig({ zone: "product_collection.list.before" })
export default CollectionList
