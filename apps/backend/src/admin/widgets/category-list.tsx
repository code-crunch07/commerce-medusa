import { defineWidgetConfig } from "@medusajs/admin-sdk"
import { ArrowDownMini, ArrowUpMini, ChevronRightMini, FolderOpen, Plus } from "@medusajs/icons"
import { Button, Container, Heading, IconButton, Input, StatusBadge, Text, toast } from "@medusajs/ui"
import { useMutation, useQuery } from "@tanstack/react-query"
import { useState } from "react"
import { Link } from "react-router-dom"
import { Empty, Wait } from "../lib/empty"
import { type Main, many, Shot, useFresh } from "../lib/groups"
import { request } from "../lib/request"
import { SimpleList } from "../lib/simple-list"

const CategoryList = () => {
  const [q, setQ] = useState(""), [open, setOpen] = useState<string[]>([]), fresh = useFresh(), term = q.trim().toLowerCase(), has = (x: { name: string }) => x.name.toLowerCase().includes(term)
  const { data, error } = useQuery({ queryKey: ["shop-categories"], queryFn: () => request<{ categories: Main[]; loose: number }>("/admin/shop-categories") })
  const move = useMutation({ mutationFn: (x: { id: string; move: number }) => request(`/admin/shop-categories/${x.id}`, { move: x.move }), onSuccess: fresh, onError: (e) => toast.error(e.message) })
  const all = data?.categories ?? [], rows = all.filter((m) => !term || has(m) || m.types.some(has))
  return (
    <SimpleList name="categories" link="Full table">{(toTable) => (
      <Container className="divide-y p-0">
        <div className="flex flex-wrap items-center justify-between gap-3 px-6 py-4">
          <div><Heading>Categories</Heading><Text size="small" className="text-ui-fg-subtle">In the order the website lists them. Each one has product types inside.</Text></div>
          <div className="flex flex-wrap items-center gap-2 max-sm:w-full"><Input type="search" size="small" aria-label="Search categories" placeholder="Category or type" className="w-56 max-sm:w-full" value={q} onChange={(e) => setQ(e.target.value)} />{toTable}<Button size="small" asChild><Link to="/add-category"><Plus />Add category</Link></Button></div>
        </div>
        {!!data?.loose && <div className="etz-check"><Text size="small" weight="plus">{many(data.loose, "product")} {data.loose === 1 ? "has" : "have"} no category</Text><Text size="small">Customers only find {data.loose === 1 ? "it" : "them"} by searching. <Link className="text-ui-fg-interactive" to="/products?tab=no_category">See which</Link></Text></div>}
        {error ? <Text className="px-6 py-8">{error.message}</Text> : !data ? <Wait /> : !rows.length ? <Empty icon={FolderOpen} title={term ? "No categories match" : "No categories yet"} text={term ? "Try another word." : "Add one to group your products."} /> : rows.map((m) => {
          const i = all.indexOf(m), types = term && !has(m) ? m.types.filter(has) : m.types, shown = types.length > 0 && (open.includes(m.id) || (!!term && !has(m)))
          return (
            <div key={m.id}>
              <div className="etz-row etz-cat">
                <IconButton size="small" variant="transparent" aria-label={`Product types in ${m.name}`} aria-expanded={shown} disabled={!m.types.length} onClick={() => setOpen((l) => (l.includes(m.id) ? l.filter((x) => x !== m.id) : [...l, m.id]))}><ChevronRightMini className={shown ? "rotate-90" : ""} /></IconButton>
                <Shot src={m.photo} />
                <div className="etz-who"><Link to={`/categories/${m.id}`} className="etz-name">{m.name}</Link><Text size="small" className="text-ui-fg-subtle">{many(m.products, "product")}, {many(m.types.length, "type")}</Text></div>
                {!m.visible && <StatusBadge color="grey">Hidden</StatusBadge>}
                {!term && <div className="flex shrink-0"><IconButton size="small" variant="transparent" aria-label={`Move ${m.name} up`} disabled={!i || move.isPending} onClick={() => move.mutate({ id: m.id, move: -1 })}><ArrowUpMini /></IconButton><IconButton size="small" variant="transparent" aria-label={`Move ${m.name} down`} disabled={i === all.length - 1 || move.isPending} onClick={() => move.mutate({ id: m.id, move: 1 })}><ArrowDownMini /></IconButton></div>}
              </div>
              {shown && <ul className="etz-types">{types.map((t) => <li key={t.id}><Link to={`/categories/${t.id}`}><span>{t.name}</span>{!t.visible && <StatusBadge color="grey">Hidden</StatusBadge>}<small>{many(t.products, "product")}</small></Link></li>)}</ul>}
            </div>
          )
        })}
      </Container>
    )}</SimpleList>
  )
}

export const config = defineWidgetConfig({ zone: "product_category.list.before" })
export default CategoryList
