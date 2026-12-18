import { defineWidgetConfig } from "@medusajs/admin-sdk"
import type { AdminProductCategory, DetailWidgetProps } from "@medusajs/framework/types"
import { ChevronRightMini, Plus } from "@medusajs/icons"
import { Button, Container, Heading, StatusBadge, Text, toast, usePrompt } from "@medusajs/ui"
import { useMutation, useQuery } from "@tanstack/react-query"
import { Link, useNavigate } from "react-router-dom"
import { Wait } from "../lib/empty"
import { Address, many, NameForm, ProductsIn, Shot, type Type, useFresh, Visible } from "../lib/groups"
import { request } from "../lib/request"
import { SimpleList } from "../lib/simple-list"

const CategoryPage = ({ id }: { id: string }) => {
  const ask = usePrompt(), go = useNavigate(), fresh = useFresh()
  const { data, error } = useQuery({ queryKey: ["shop-categories", id], queryFn: () => request<{ category: Type; types: Type[] | null; parent: { id: string; name: string; handle: string; visible: boolean } | null }>(`/admin/shop-categories/${id}`), retry: false })
  const drop = useMutation({ mutationFn: () => request(`/admin/shop-categories/${id}`, undefined, "DELETE"), onSuccess: () => { toast.success(`${data?.category.name} is deleted`); go(data?.parent ? `/categories/${data.parent.id}` : "/categories"); setTimeout(fresh, 800) }, onError: (e) => toast.error(e.message) })
  if (error) return <Container><Text>{error.message}</Text></Container>
  if (!data) return <Container className="p-0"><Wait /></Container>
  const { category: c, types, parent } = data, full = !!types && (types.length > 0 || c.products > 0)
  const remove = async () => { if (await ask({ title: `Delete ${c.name}?`, description: parent ? `Its ${many(c.products, "product")} stay${c.products === 1 ? "s" : ""} in ${parent.name}. This cannot be undone.` : "This cannot be undone.", confirmText: "Delete", cancelText: "Keep it" })) drop.mutate() }
  return (
    <div className="flex flex-col gap-3">
      <Container className="divide-y p-0">
        <div className="flex flex-wrap items-center justify-between gap-3 px-6 py-5">
          <div className="flex min-w-0 items-center gap-4"><Shot src={c.photo} /><div className="min-w-0"><Heading className="!text-lg">{c.name}</Heading><Text size="small" className="text-ui-fg-subtle">{parent ? <>Product type in <Link className="text-ui-fg-interactive" to={`/categories/${parent.id}`}>{parent.name}</Link></> : "Main category"}, {many(c.products, "product")}</Text></div></div>
          <label className="flex items-center gap-3 text-sm font-medium"><span>On the website</span><Visible kind="categories" id={c.id} name={c.name} on={c.visible} /></label>
        </div>
        {!c.visible && <Text size="small" className="text-ui-fg-subtle px-6 py-3">{parent ? `Hidden: the filter for this type is gone. Its products still show in ${parent.name}.` : "Hidden: its page and menu entry are gone. Its products can still be found by searching."}</Text>}
        {c.visible && parent && !parent.visible && <Text size="small" className="text-ui-fg-subtle px-6 py-3">{parent.name} is hidden, so this type does not show either.</Text>}
        <NameForm key={`${c.name}|${c.about}`} kind="categories" of={c} hint={parent ? "Only you see this." : "Shown under the heading of the category page and in search engines."} />
        <Address path={parent ? `/categories/${parent.handle}?${new URLSearchParams({ sub: c.name })}` : `/categories/${c.handle}`} on={c.visible && (!parent || parent.visible)} />
      </Container>
      {types && <Container className="divide-y p-0">
        <div className="flex flex-wrap items-center justify-between gap-3 px-6 py-4"><div><Heading level="h2">Product types</Heading><Text size="small" className="text-ui-fg-subtle">Filters at the top of the category page. Set their order in the menu under <Link className="text-ui-fg-interactive" to="/menus">Menus</Link>.</Text></div><Button size="small" variant="secondary" asChild><Link to={`/add-category?parent=${c.id}`}><Plus />Add type</Link></Button></div>
        {types.length ? types.map((t) => <Link key={t.id} to={`/categories/${t.id}`} className="etz-row"><Shot src={t.photo} /><div className="etz-who"><Text weight="plus">{t.name}</Text><Text size="small" className="text-ui-fg-subtle">{many(t.products, "product")}</Text></div>{!t.visible && <StatusBadge color="grey">Hidden</StatusBadge>}<ChevronRightMini className="text-ui-fg-muted" /></Link>) : <Text size="small" className="text-ui-fg-subtle px-6 py-5">No types yet. Add some when the category has many products.</Text>}
      </Container>}
      <ProductsIn key={c.id} kind="categories" id={c.id} name={c.name} text="A product sits in one category. Adding it here takes it out of the one it was in." left={parent ? `It stays in ${parent.name}.` : "It has no category now."} />
      <div className="flex flex-wrap items-center justify-between gap-3 px-1 pb-2"><Text size="small" className="text-ui-fg-subtle">{full ? "To delete this category, first move its products and delete its types." : "You can also hide it with the switch above."}</Text><Button size="small" variant="danger" disabled={full} isLoading={drop.isPending} onClick={remove}>Delete {parent ? "type" : "category"}</Button></div>
    </div>
  )
}
/** A category in plain words, in place of Medusa's own boxes. */
const CategorySummary = ({ data: { id } }: DetailWidgetProps<AdminProductCategory>) => <SimpleList name="category" link="All details">{(toAll) => <><CategoryPage key={id} id={id} /><div className="flex justify-end">{toAll}</div></>}</SimpleList>

export const config = defineWidgetConfig({ zone: "product_category.details.before" })
export default CategorySummary
