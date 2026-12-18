import { XMarkMini } from "@medusajs/icons"
import { Button, Heading, IconButton, Input, Text, Textarea, toast } from "@medusajs/ui"
import { useMutation } from "@tanstack/react-query"
import { useState } from "react"
import { useNavigate } from "react-router-dom"
import { Field, Part, type PickedProduct, ProductPicker, Thumb } from "../../lib/fields"
import { useFresh } from "../../lib/groups"
import { request } from "../../lib/request"

const AddCollectionPage = () => {
  const [f, setF] = useState({ name: "", about: "", products: [] as PickedProduct[] }), [tried, setTried] = useState(false), go = useNavigate(), fresh = useFresh(), bad = tried && !f.name.trim()
  const save = useMutation({ mutationFn: () => request<{ id: string }>("/admin/shop-collections", { name: f.name, about: f.about, product_ids: f.products.map((p) => p.id) }), onSuccess: (r) => { fresh(); toast.success(`${f.name.trim()} is saved`); go(`/collections/${r.id}`) }, onError: (e) => toast.error(e.message) })
  const submit = () => { setTried(true); if (!f.name.trim()) { document.getElementById("l-name")?.focus(); return } save.mutate() }
  return (
    <form className="etz-add flex max-w-3xl flex-col gap-4" onSubmit={(e) => { e.preventDefault(); submit() }}>
      <div className="flex flex-wrap items-end justify-between gap-3 px-1 pt-3"><div><Heading className="!text-[26px] !leading-8">Add collection</Heading><Text className="text-ui-fg-subtle">A hand-picked group with its own page. Only the name is needed.</Text></div><Button type="submit" isLoading={save.isPending}>Save collection</Button></div>
      <Part title="Details">
        <Field id="l-name" label="Name" hint={bad ? "Add a name." : undefined}><Input id="l-name" maxLength={60} placeholder="Work from home" aria-invalid={bad} value={f.name} onChange={(e) => setF({ ...f, name: e.target.value })} /></Field>
        <Field id="l-about" label="Description (optional)" hint="Shown under the heading of the page and in search engines."><Textarea id="l-about" rows={2} maxLength={300} value={f.about} onChange={(e) => setF({ ...f, about: e.target.value })} /></Field>
      </Part>
      <Part title="Products" text="A product can be in one collection. Adding it here takes it out of another one.">
        {f.products.length > 0 && <ul className="divide-y border border-ui-border-base">{f.products.map((p) => <li key={p.id} className="flex items-center gap-3 p-2"><Thumb src={p.thumbnail} /><Text size="small" className="min-w-0 flex-1">{p.title}</Text><IconButton type="button" size="small" variant="transparent" aria-label={`Remove ${p.title}`} onClick={() => setF({ ...f, products: f.products.filter((x) => x.id !== p.id) })}><XMarkMini /></IconButton></li>)}</ul>}
        {f.products.length < 100 && <Field id="l-products" label="Add a product"><ProductPicker key={f.products.length} id="l-products" value={null} onPick={(p) => !f.products.some((x) => x.id === p.id) && setF({ ...f, products: [...f.products, p] })} /></Field>}
      </Part>
    </form>
  )
}

export default AddCollectionPage
