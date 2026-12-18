import { ArrowUpRightOnBox, Photo, Plus, XMarkMini } from "@medusajs/icons"
import { Button, Container, Heading, IconButton, Input, Switch, Text, Textarea, toast } from "@medusajs/ui"
import { keepPreviousData, useMutation, useQuery, useQueryClient } from "@tanstack/react-query"
import { useState } from "react"
import { Link } from "react-router-dom"
import { Wait } from "./empty"
import { Field, ProductPicker } from "./fields"
import { request } from "./request"

export type Type = { id: string; name: string; handle: string; about: string; visible: boolean; parent_id: string | null; products: number; photo: string | null }
export type Main = Type & { types: Type[] }
export type Group = { id: string; name: string; handle: string; about: string; visible: boolean; products: number; photos: string[] }
export type Kind = "categories" | "collections"
export const many = (n: number, one: string) => `${n} ${one}${n === 1 ? "" : "s"}`
export const Shot = ({ src }: { src?: string | null }) => (src ? <img src={src} alt="" loading="lazy" className="etz-shot" /> : <span className="etz-empty etz-shot"><Photo /></span>)
/** Everything that shows categories or collections loads again after a change. */
export const useFresh = () => { const client = useQueryClient(); return () => { for (const k of ["shop-categories", "collections", "group-products", "etzin-categories", "products", "categories", "product_collections"]) client.invalidateQueries({ queryKey: [k] }) } }

/** Shows or hides a category or collection on the website. */
export const Visible = ({ kind, id, name, on }: { kind: Kind; id: string; name: string; on: boolean }) => {
  const fresh = useFresh(), turn = useMutation({ mutationFn: (visible: boolean) => request(`/admin/shop-${kind}/${id}`, { visible }), onSuccess: (_, v) => { fresh(); toast.success(`${name} is ${v ? "on the website" : "hidden"}. The website updates within a minute.`) }, onError: (e) => toast.error(e.message) })
  return <Switch aria-label={`Show ${name} on the website`} checked={on} disabled={turn.isPending} onCheckedChange={(x) => turn.mutate(x)} />
}

/** Name and description, saved together. */
export const NameForm = ({ kind, of, hint }: { kind: Kind; of: { id: string; name: string; about: string }; hint: string }) => {
  const [f, setF] = useState({ name: of.name, about: of.about }), fresh = useFresh(), same = f.name.trim() === of.name && f.about.trim() === of.about
  const save = useMutation({ mutationFn: () => request(`/admin/shop-${kind}/${of.id}`, f), onSuccess: () => { fresh(); toast.success("Saved. The website updates within a minute.") }, onError: (e) => toast.error(e.message) })
  return (
    <form className="flex flex-col gap-5 px-6 py-5" onSubmit={(e) => { e.preventDefault(); if (f.name.trim() && !same) save.mutate() }}>
      <Field id="g-name" label="Name"><Input id="g-name" maxLength={60} value={f.name} aria-invalid={!f.name.trim()} onChange={(e) => setF({ ...f, name: e.target.value })} /></Field>
      <Field id="g-about" label="Description (optional)" hint={hint}><Textarea id="g-about" rows={2} maxLength={300} value={f.about} onChange={(e) => setF({ ...f, about: e.target.value })} /></Field>
      <Button type="submit" size="small" className="self-start" disabled={same || !f.name.trim()} isLoading={save.isPending}>Save</Button>
    </form>
  )
}

type Row = { id: string; title: string; thumbnail: string | null; hidden: boolean; where: string[] }
/** The products in a category or collection, with search, adding and taking out. */
export const ProductsIn = ({ kind, id, name, text, left }: { kind: Kind; id: string; name: string; text: string; left: string }) => {
  const [q, setQ] = useState(""), [from, setFrom] = useState(0), [adding, setAdding] = useState(false), [n, setN] = useState(0), fresh = useFresh()
  const params = new URLSearchParams({ offset: String(from), ...(q.trim() ? { q: q.trim() } : {}) }).toString(), path = `/admin/shop-${kind}/${id}/products`
  const { data, error } = useQuery({ queryKey: ["group-products", id, params], queryFn: () => request<{ count: number; limit: number; products: Row[] }>(`${path}?${params}`), placeholderData: keepPreviousData })
  const change = useMutation({ mutationFn: (x: { add?: string[]; remove?: string[]; title: string }) => request(path, { add: x.add ?? [], remove: x.remove ?? [] }), onSuccess: (_, x) => { fresh(); setN((i) => i + 1); if (x.remove && data?.products.length === 1) setFrom(0); toast.success(x.add ? `${x.title} is in ${name}` : `${x.title} is taken out. ${left}`) }, onError: (e) => toast.error(e.message) })
  return (
    <Container className="divide-y p-0">
      <div className="flex flex-wrap items-center justify-between gap-3 px-6 py-4">
        <div className="min-w-0"><Heading level="h2">Products</Heading><Text size="small" className="text-ui-fg-subtle">{text}</Text></div>
        <div className="flex flex-wrap items-center gap-2"><Input type="search" size="small" aria-label={`Search products in ${name}`} placeholder="Product name" className="w-48" value={q} onChange={(e) => { setQ(e.target.value); setFrom(0) }} /><Button size="small" variant={adding ? "secondary" : "primary"} onClick={() => setAdding(!adding)}>{adding ? "Done" : <><Plus />Add products</>}</Button></div>
      </div>
      {adding && <div className="etz-adding px-6 py-4"><Field id="g-add" label="Choose a product to add it"><ProductPicker key={n} id="g-add" value={null} onPick={(p) => change.mutate({ add: [p.id], title: p.title })} /></Field></div>}
      {error ? <Text className="px-6 py-6">{error.message}</Text> : !data ? <Wait rows={3} /> : !data.products.length ? <Text size="small" className="text-ui-fg-subtle px-6 py-6">{q.trim() ? "No products match." : "No products yet."}</Text> : data.products.map((p) => (
        <div key={p.id} className="etz-row">
          <Shot src={p.thumbnail} />
          <div className="etz-who"><Link to={`/products/${p.id}`} className="etz-name line-clamp-2">{p.title}</Link><Text size="small" className="text-ui-fg-subtle">{[p.where.at(-1) ?? "No category", p.hidden && "hidden on the website"].filter(Boolean).join(", ")}</Text></div>
          <IconButton size="small" variant="transparent" aria-label={`Take ${p.title} out`} disabled={change.isPending} onClick={() => change.mutate({ remove: [p.id], title: p.title })}><XMarkMini /></IconButton>
        </div>
      ))}
      {data && data.count > data.limit && <div className="flex items-center justify-between px-6 py-4"><Text size="small" className="text-ui-fg-subtle">{from + 1} to {Math.min(from + data.limit, data.count)} of {data.count}</Text><div className="flex gap-2"><Button size="small" variant="secondary" disabled={!from} onClick={() => setFrom(Math.max(0, from - data.limit))}>Previous</Button><Button size="small" variant="secondary" disabled={from + data.limit >= data.count} onClick={() => setFrom(from + data.limit)}>Next</Button></div></div>}
    </Container>
  )
}

/** The page's address on the website, to copy into a menu, banner or slide. */
export const Address = ({ path, on }: { path: string; on: boolean }) => {
  const { data } = useQuery({ queryKey: ["etzin-store-url"], queryFn: () => request<{ store_url: string }>("/admin/overview/counts") })
  const copy = () => navigator.clipboard.writeText(path).then(() => toast.success("Link copied"), () => toast.error("Select the link and copy it."))
  return <div className="flex flex-wrap items-center gap-x-4 gap-y-2 px-6 py-4"><div className="min-w-0 flex-1"><Text size="small" weight="plus">Link</Text><Text size="small" className="text-ui-fg-subtle break-all">{path}</Text></div><Button size="small" variant="secondary" onClick={copy}>Copy link</Button>{on && data && <Button size="small" variant="secondary" asChild><a href={data.store_url.replace(/\/$/, "") + path} target="_blank" rel="noopener noreferrer">See it<ArrowUpRightOnBox /></a></Button>}</div>
}
