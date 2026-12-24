import { defineWidgetConfig } from "@medusajs/admin-sdk"
import type { AdminProduct, DetailWidgetProps } from "@medusajs/framework/types"
import { ArrowUpRightOnBox } from "@medusajs/icons"
import { Button, Container, Heading, StatusBadge, Text, toast } from "@medusajs/ui"
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query"
import { useState } from "react"
import { Link } from "react-router-dom"
import { Wait } from "../lib/empty"
import { useCounts } from "../lib/overview"
import { request } from "../lib/request"

type V = { id: string; title: string; sku: string | null; price: number | null; mrp: number | null; stock: number | null; low: boolean; stock_item: string | null }
type Draft = Record<string, { price: string; mrp: string }>
const text = (n: number | null) => (n === null ? "" : String(n))
/** On a product: prices and MRP to change in place, and how many are left. */
const ProductPrice = ({ data: p }: DetailWidgetProps<AdminProduct>) => {
  const client = useQueryClient(), key = ["products", "etzin-prices", p.id], { data, error } = useQuery({ queryKey: key, queryFn: () => request<{ gold: "keep" | "parts" | null; variants: V[] }>(`/admin/shop-products/${p.id}`) }), { data: counts } = useCounts(), [draft, setDraft] = useState<Draft>({})
  const list = data?.variants ?? [], val = (v: V) => draft[v.id] ?? { price: text(v.price), mrp: text(v.mrp) }, changed = list.filter((v) => val(v).price.trim() !== text(v.price) || val(v).mrp.trim() !== text(v.mrp))
  const set = (v: V, x: Partial<Draft[string]>) => setDraft((d) => ({ ...d, [v.id]: { ...val(v), ...x } }))
  const done = (m: string) => { client.invalidateQueries({ queryKey: ["products"] }); toast.success(m) }
  const save = useMutation({
    mutationFn: () => request<{ variants: V[] }>(`/admin/shop-products/${p.id}`, { variants: changed.map((v) => ({ id: v.id, price: Number(val(v).price.trim() || NaN), mrp: val(v).mrp.trim() ? Number(val(v).mrp) : null })) }),
    onSuccess: (d) => { client.setQueryData(key, d); setDraft({}); done("Prices saved. The website updates within a minute.") }, onError: (e) => toast.error(e.message),
  })
  const publish = useMutation({ mutationFn: () => request(`/admin/products/${p.id}`, { status: "published" }), onSuccess: () => done("The product is on your website."), onError: (e) => toast.error(e.message) })
  return (
    <Container className="etz-first etz-price divide-y p-0">
      <div className="flex flex-wrap items-center justify-between gap-3 px-6 py-4">
        <div><Heading level="h2">Price and stock</Heading><Text size="small" className="text-ui-fg-subtle">Prices include GST. The MRP shows crossed out on your website.{data?.gold && (data.gold === "parts" ? " The price is worked out from the gold rate, below." : " The gold part of the price follows the gold rate.")}</Text></div>
        <div className="flex flex-wrap gap-2"><Button size="small" variant="secondary" asChild><Link to="edit">Edit details</Link></Button><Button size="small" variant="secondary" asChild><Link to="media?view=edit">{p.images?.length ? "Photos" : "Add photos"}</Link></Button>
          {p.status === "published" ? counts && <Button size="small" variant="secondary" asChild><a href={`${counts.store_url}/products/${p.handle}`} target="_blank" rel="noopener noreferrer">View on website<ArrowUpRightOnBox /></a></Button> : <Button size="small" isLoading={publish.isPending} onClick={() => publish.mutate()}>Show on website</Button>}</div>
      </div>
      {error ? <Text className="px-6 py-5">{error.message}</Text> : !data ? <Wait rows={1} /> : !list.length ? <Text size="small" className="text-ui-fg-subtle px-6 py-5">Add an option under Variants below to give this product a price.</Text> : (
        <form onSubmit={(e) => { e.preventDefault(); if (changed.length) save.mutate() }}>
          <div className="etz-list" data-long={list.length > 6 || undefined}>{list.map((v) => {
            const x = val(v), price = Number(x.price), mrp = Number(x.mrp), off = price > 0 && mrp > price ? Math.round((1 - price / mrp) * 100) : 0, name = v.title === "Default" ? p.title : v.title
            return (
              <div key={v.id} className="etz-variant">
                <div className="min-w-0"><Text weight="plus" className="break-words">{list.length === 1 && v.title === "Default" ? "One option" : v.title}</Text>{v.sku && <Text size="small" className="text-ui-fg-subtle">{v.sku}</Text>}</div>
                {(["price", "mrp"] as const).map((k) => <label key={k}><span>{k === "price" ? "Price" : "MRP"}</span><span className="etz-money">₹<input inputMode="decimal" autoComplete="off" aria-label={`${k === "price" ? "Price" : "MRP"} of ${name}`} readOnly={k === "price" && data?.gold === "parts"} value={x[k]} onChange={(e) => set(v, { [k]: e.target.value.replace(/[^\d.]/g, "") })} /></span></label>)}
                <Text size="small" className="etz-off">{off ? `${off}% off` : ""}</Text>
                <div className="etz-stock">{v.stock === null ? <StatusBadge color="green">Always in stock</StatusBadge> : <StatusBadge color={v.stock ? (v.low ? "orange" : "green") : "red"}>{v.stock ? `${v.stock} left` : "Sold out"}</StatusBadge>}{v.stock !== null && v.stock_item && <Link to={`/inventory/${v.stock_item}`} className="text-ui-fg-interactive txt-small">Change stock</Link>}</div>
              </div>
            )
          })}</div>
          {changed.length > 0 && <div className="etz-save"><Text size="small" weight="plus">{changed.length === 1 ? "1 change" : `${changed.length} options changed`}, not saved yet</Text><Button size="small" type="button" variant="secondary" onClick={() => setDraft({})}>Undo</Button><Button size="small" type="submit" isLoading={save.isPending}>Save prices</Button></div>}
        </form>
      )}
    </Container>
  )
}

export const config = defineWidgetConfig({ zone: "product.details.before" })
export default ProductPrice
