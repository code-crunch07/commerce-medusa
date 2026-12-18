import { defineWidgetConfig } from "@medusajs/admin-sdk"
import { Buildings, Photo } from "@medusajs/icons"
import { Button, StatusBadge, Text, toast } from "@medusajs/ui"
import { useMutation, useQueryClient } from "@tanstack/react-query"
import { useState } from "react"
import { Link } from "react-router-dom"
import { Empty } from "../lib/empty"
import { List } from "../lib/list"
import { request } from "../lib/request"
import { SimpleList } from "../lib/simple-list"

type Row = { id: string; product_id: string; title: string; option: string; sku: string | null; thumbnail: string | null; hidden: boolean; shelf: number | null; kept: number; left: number | null; low: boolean }
const Item = ({ v }: { v: Row }) => {
  const client = useQueryClient(), now = v.shelf === null ? "" : String(v.shelf), [edit, setEdit] = useState<string | null>(null), value = edit ?? now, changed = value !== now, name = [v.title, v.option].filter(Boolean).join(", ")
  const save = useMutation({
    mutationFn: () => request("/admin/stock", { id: v.id, quantity: value === "" ? null : Number(value) }),
    onSuccess: async () => { await client.invalidateQueries({ queryKey: ["stock"] }); for (const k of ["products", "overview", "inventory_items", "orders"]) client.invalidateQueries({ queryKey: [k] }); setEdit(null); toast.success(value === "" ? "Saved. This can always be bought now." : "Stock saved. The website updates within a minute.") },
    onError: (e) => toast.error(e.message),
  })
  return (
    <form className="etz-row etz-product etz-count-row" onSubmit={(e) => { e.preventDefault(); if (changed && !save.isPending) save.mutate() }}>
      {v.thumbnail ? <img src={v.thumbnail} alt="" loading="lazy" /> : <span className="etz-empty !mb-0"><Photo /></span>}
      <div className="etz-who"><Link to={`/products/${v.product_id}`} className="etz-name line-clamp-2">{v.title}</Link><Text size="small" className="text-ui-fg-subtle truncate">{[v.option, v.sku, v.hidden && "Hidden on website"].filter(Boolean).join(", ")}</Text></div>
      <div className="etz-state"><StatusBadge color={v.left === null ? "grey" : !v.left ? "red" : v.low ? "orange" : "green"}>{v.left === null ? "Not counted" : v.left ? `${v.left} to sell` : "Sold out"}</StatusBadge>{v.kept > 0 && <Text size="small" className="text-ui-fg-subtle w-full">{v.kept} set aside for orders</Text>}</div>
      <label className="etz-shelf"><span>On the shelf</span><input inputMode="numeric" autoComplete="off" maxLength={7} placeholder="Any" aria-label={`On the shelf: ${name}`} value={value} onChange={(e) => setEdit(e.target.value.replace(/\D/g, ""))} /></label>
      <div className="etz-act">{changed && <Button size="small" type="submit" isLoading={save.isPending}>Save</Button>}</div>
    </form>
  )
}
const StockList = () => (
  <SimpleList name="stock">{(toTable) => (
    <List<Row> title="Inventory" about="Type how many you have. Leave it empty to keep selling without counting, or type 0 for sold out." path="/admin/stock" name="stock" search="Product, option or SKU"
      states={[["all", "All"], ["sold_out", "Sold out"], ["low", "Running low"], ["counted", "Counted"]]} actions={<>{toTable}<Button size="small" variant="secondary" asChild><Link to="/reports?tab=reorder">Reorder list</Link></Button></>}
      empty={(f) => <Empty icon={Buildings} title={f ? "Nothing matches" : "Nothing here"} text={f ? "Try another word, or open All." : "Products appear here once you count their stock."} />}>{(v) => <Item key={v.id} v={v} />}</List>
  )}</SimpleList>
)

export const config = defineWidgetConfig({ zone: "inventory_item.list.before" })
export default StockList
