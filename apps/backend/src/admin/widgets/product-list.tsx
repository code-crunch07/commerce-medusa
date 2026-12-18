import { defineWidgetConfig } from "@medusajs/admin-sdk"
import { ChevronRightMini, Photo, Plus, Tag } from "@medusajs/icons"
import { Button, StatusBadge, Text } from "@medusajs/ui"
import { Link } from "react-router-dom"
import { Empty } from "../lib/empty"
import { List } from "../lib/list"
import { rupees } from "../lib/quotes"
import { SimpleList } from "../lib/simple-list"

type Row = { id: string; title: string; thumbnail: string | null; status: string; categories: string[]; low: number | null; high: number | null; mrp: number | null; options: number; sold_out: number; stock: number | null; running_low: boolean }
const stock = (p: Row) => (!p.options ? ["No options", "grey"] : p.sold_out === p.options ? ["Sold out", "red"] : p.sold_out ? [`${p.sold_out} of ${p.options} sold out`, "orange"] : p.stock === null ? ["In stock", "green"] : [`${p.stock} left`, p.running_low ? "orange" : "green"]) as [string, "green" | "orange" | "red" | "grey"]
const ProductList = () => (
  <SimpleList name="products">{(toTable) => (
    <List<Row> title="Products" about="Open a product to change its price, photos or details" path="/admin/shop-products" name="products" search="Product name"
      states={[["all", "All"], ["sold_out", "Sold out"], ["draft", "Hidden"], ["no_photo", "No photo"], ["no_category", "No category"]]}
      actions={<>{toTable}<Button size="small" variant="secondary" asChild><Link to="/bulk-edit">Bulk edit</Link></Button><Button size="small" asChild><Link to="/add-product"><Plus />Add product</Link></Button></>}
      empty={(f) => <Empty icon={Tag} title={f ? "No products match" : "No products here"} text={f ? "Try another word, or open All." : "Nothing to fix in this list."} />}>
      {(p) => {
        const [label, color] = stock(p)
        return (
          <Link key={p.id} to={`/products/${p.id}`} className="etz-row etz-product">
            {p.thumbnail ? <img src={p.thumbnail} alt="" loading="lazy" /> : <span className="etz-empty !mb-0"><Photo /></span>}
            <div className="etz-who"><Text weight="plus" className="line-clamp-2">{p.title}</Text><Text size="small" className="text-ui-fg-subtle truncate">{[p.categories[0] ?? "No category", p.options > 1 && `${p.options} options`].filter(Boolean).join(", ")}</Text></div>
            <div className="etz-state">{p.status !== "published" && <StatusBadge color="grey">Hidden</StatusBadge>}<StatusBadge color={color}>{label}</StatusBadge></div>
            <div className="etz-sum"><Text weight="plus">{p.low === null ? "No price" : p.low === p.high ? rupees(p.low) : `From ${rupees(p.low)}`}</Text>{p.mrp && p.low && p.mrp > p.low ? <Text size="small" className="text-ui-fg-subtle">MRP {rupees(p.mrp)}</Text> : null}</div>
            <ChevronRightMini className="text-ui-fg-muted max-sm:hidden" />
          </Link>
        )
      }}
    </List>
  )}</SimpleList>
)

export const config = defineWidgetConfig({ zone: "product.list.before" })
export default ProductList
