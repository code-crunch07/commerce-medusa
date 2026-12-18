import { Button, Heading, Input, Text, Textarea, toast } from "@medusajs/ui"
import { useMutation, useQuery } from "@tanstack/react-query"
import { useState } from "react"
import { useNavigate, useSearchParams } from "react-router-dom"
import { Field, Part } from "../../lib/fields"
import { type Main, useFresh } from "../../lib/groups"
import { request } from "../../lib/request"

const AddCategoryPage = () => {
  const [url] = useSearchParams(), [f, setF] = useState({ name: "", about: "", parent_id: url.get("parent") ?? "" }), [tried, setTried] = useState(false), go = useNavigate(), fresh = useFresh(), bad = tried && !f.name.trim()
  const { data } = useQuery({ queryKey: ["shop-categories"], queryFn: () => request<{ categories: Main[] }>("/admin/shop-categories") }), main = data?.categories.find((c) => c.id === f.parent_id)
  const save = useMutation({ mutationFn: () => request<{ id: string }>("/admin/shop-categories", f), onSuccess: (r) => { fresh(); toast.success(`${f.name.trim()} is saved. Now add its products.`); go(`/categories/${r.id}`) }, onError: (e) => toast.error(e.message) })
  const submit = () => { setTried(true); if (!f.name.trim()) { document.getElementById("k-name")?.focus(); return } save.mutate() }
  return (
    <form className="etz-add flex max-w-3xl flex-col gap-4" onSubmit={(e) => { e.preventDefault(); submit() }}>
      <div className="flex flex-wrap items-end justify-between gap-3 px-1 pt-3"><div><Heading className="!text-[26px] !leading-8">Add category</Heading><Text className="text-ui-fg-subtle">You add products to it on the next page.</Text></div><Button type="submit" isLoading={save.isPending}>Save category</Button></div>
      <Part title="Details">
        <Field id="k-parent" label="Where it goes" hint={main ? `A product type: a filter on the ${main.name} page.` : "A main category gets its own page, and joins the menus once it has products."}><select id="k-parent" className="etz-select" value={f.parent_id} onChange={(e) => setF({ ...f, parent_id: e.target.value })}><option value="">Main category</option>{data && <optgroup label="Product type inside">{data.categories.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}</optgroup>}</select></Field>
        <Field id="k-name" label="Name" hint={bad ? "Add a name." : undefined}><Input id="k-name" maxLength={60} placeholder={main ? "Wireless chargers" : "Chargers & Power"} aria-invalid={bad} value={f.name} onChange={(e) => setF({ ...f, name: e.target.value })} /></Field>
        {!main && <Field id="k-about" label="Description (optional)" hint="Shown under the heading of the category page and in search engines."><Textarea id="k-about" rows={2} maxLength={300} value={f.about} onChange={(e) => setF({ ...f, about: e.target.value })} /></Field>}
      </Part>
    </form>
  )
}

export default AddCategoryPage
