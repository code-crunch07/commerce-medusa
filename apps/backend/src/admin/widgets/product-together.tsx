import { defineWidgetConfig } from "@medusajs/admin-sdk"
import type { AdminProduct, DetailWidgetProps } from "@medusajs/framework/types"
import { Plus } from "@medusajs/icons"
import { Button, Container, Heading, StatusBadge, Text, toast } from "@medusajs/ui"
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query"
import { useState } from "react"
import { Link } from "react-router-dom"
import { Wait } from "../lib/empty"
import { Field, type PickedProduct, ProductPicker, swap, Thumb, Tools } from "../lib/fields"
import { Shot } from "../lib/groups"
import { rupees } from "../lib/quotes"
import { request } from "../lib/request"

type Data = { max: number; products: (PickedProduct & { low: number | null; problem: string })[]; suggested: PickedProduct[] }
/** On a product: what the website offers next to it, with one button to buy them all. */
const ProductTogether = ({ data: p }: DetailWidgetProps<AdminProduct>) => {
  const client = useQueryClient(), key = ["products", "etzin-together", p.id], path = `/admin/shop-products/${p.id}/together`, { data: d, error } = useQuery({ queryKey: key, queryFn: () => request<Data>(path) }), [adding, setAdding] = useState(false)
  const save = useMutation({ mutationFn: (ids: string[]) => request<Data>(path, { ids }), onSuccess: (x) => { client.setQueryData(key, x); client.invalidateQueries({ queryKey: ["products", "detail"] }); client.invalidateQueries({ queryKey: ["bulk-products"] }); setAdding(false); toast.success("Saved. The website updates within a minute.") }, onError: (e) => toast.error(e.message) })
  const list = d?.products ?? [], ids = list.map((x) => x.id), full = !!d && list.length >= d.max
  const add = (x: PickedProduct) => { if (x.id === p.id) toast.error("Pick another product, not this one."); else if (ids.includes(x.id)) toast.error("This one is already in the list."); else save.mutate([...ids, x.id]) }
  return (
    <Container className="etz-first divide-y p-0">
      <div className="flex flex-wrap items-center justify-between gap-3 px-6 py-4">
        <div className="min-w-0"><Heading level="h2">Bought together</Heading><Text size="small" className="text-ui-fg-subtle">Offered on this product's page with one button to add them all. Pick up to {d?.max ?? 3}.</Text></div>
        {d && (!full || adding) && <Button size="small" variant="secondary" onClick={() => setAdding(!adding)}>{adding ? "Cancel" : <><Plus />Add product</>}</Button>}
      </div>
      {adding && <div className="etz-adding px-6 py-4"><Field id="t-add" label="Choose a product to add it"><ProductPicker id="t-add" value={null} onPick={add} /></Field></div>}
      {error ? <Text className="px-6 py-5">{error.message}</Text> : !d ? <Wait rows={1} /> : list.map((x, i) => (
        <div key={x.id} className="etz-row"><Shot src={x.thumbnail} /><div className="etz-who"><Link to={`/products/${x.id}`} className="etz-name line-clamp-2">{x.title}</Link>{x.low !== null && <Text size="small" className="text-ui-fg-subtle">From {rupees(x.low)}</Text>}</div>{x.problem && <StatusBadge color="orange">{x.problem}</StatusBadge>}
          <fieldset disabled={save.isPending}><Tools name={x.title} i={i} n={list.length} onMove={(n) => save.mutate(swap(ids, i, n))} onRemove={() => save.mutate(ids.filter((y) => y !== x.id))} /></fieldset></div>
      ))}
      {d && !list.length && !adding && <Text size="small" className="text-ui-fg-subtle px-6 py-4">Nothing picked, so the website does not show this box.</Text>}
      {d && !full && d.suggested.length > 0 && <div className="flex flex-col gap-2 px-6 py-4"><Text size="small" weight="plus">For the same devices</Text><div className="grid gap-2 md:grid-cols-2">{d.suggested.map((x) => <button key={x.id} type="button" disabled={save.isPending} aria-label={`Add ${x.title}`} className="flex min-w-0 items-center gap-3 border border-ui-border-base p-2 text-left hover:bg-ui-bg-base-hover" onClick={() => add(x)}><Thumb src={x.thumbnail} /><Text size="small" className="line-clamp-2 min-w-0 flex-1">{x.title}</Text><Plus /></button>)}</div></div>}
    </Container>
  )
}
export const config = defineWidgetConfig({ zone: "product.details.before" })
export default ProductTogether
