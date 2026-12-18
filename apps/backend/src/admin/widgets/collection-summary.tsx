import { defineWidgetConfig } from "@medusajs/admin-sdk"
import type { AdminCollection, DetailWidgetProps } from "@medusajs/framework/types"
import { Button, Container, Heading, Text, toast, usePrompt } from "@medusajs/ui"
import { useMutation, useQuery } from "@tanstack/react-query"
import { useNavigate } from "react-router-dom"
import { Wait } from "../lib/empty"
import { Address, type Group, many, NameForm, ProductsIn, useFresh, Visible } from "../lib/groups"
import { request } from "../lib/request"
import { SimpleList } from "../lib/simple-list"

const CollectionPage = ({ id }: { id: string }) => {
  const ask = usePrompt(), go = useNavigate(), fresh = useFresh()
  const { data, error } = useQuery({ queryKey: ["collections", "one", id], queryFn: () => request<{ collection: Group }>(`/admin/shop-collections/${id}`), retry: false })
  const drop = useMutation({ mutationFn: () => request(`/admin/shop-collections/${id}`, undefined, "DELETE"), onSuccess: () => { toast.success(`${data?.collection.name} is deleted`); go("/collections"); setTimeout(fresh, 800) }, onError: (e) => toast.error(e.message) })
  if (error) return <Container><Text>{error.message}</Text></Container>
  if (!data) return <Container className="p-0"><Wait /></Container>
  const c = data.collection
  const remove = async () => { if (await ask({ title: `Delete ${c.name}?`, description: "Its page is removed from the website, and links to it stop working. The products stay. This cannot be undone.", confirmText: "Delete", cancelText: "Keep it" })) drop.mutate() }
  return (
    <div className="flex flex-col gap-3">
      <Container className="divide-y p-0">
        <div className="flex flex-wrap items-center justify-between gap-3 px-6 py-5"><div className="min-w-0"><Heading className="!text-lg">{c.name}</Heading><Text size="small" className="text-ui-fg-subtle">{c.products ? many(c.products, "product") : "No products yet"}</Text></div><label className="flex items-center gap-3 text-sm font-medium"><span>On the website</span><Visible kind="collections" id={c.id} name={c.name} on={c.visible} /></label></div>
        <NameForm key={`${c.name}|${c.about}`} kind="collections" of={c} hint="Shown under the heading of the page and in search engines." />
        <Address path={`/collections/${c.handle}`} on={c.visible} />
        <Text size="small" className="text-ui-fg-subtle px-6 py-3">Customers reach this page through your links. Paste the link into a menu, banner or slide.</Text>
      </Container>
      <ProductsIn key={c.id} kind="collections" id={c.id} name={c.name} text="A product can be in one collection. Adding it here takes it out of another one. Its category stays the same." left="It stays in your shop." />
      <div className="flex justify-end px-1 pb-2"><Button size="small" variant="danger" isLoading={drop.isPending} onClick={remove}>Delete collection</Button></div>
    </div>
  )
}
/** A collection in plain words, in place of Medusa's own boxes. */
const CollectionSummary = ({ data: { id } }: DetailWidgetProps<AdminCollection>) => <SimpleList name="collection" link="All details">{(toAll) => <><CollectionPage key={id} id={id} /><div className="flex justify-end">{toAll}</div></>}</SimpleList>

export const config = defineWidgetConfig({ zone: "product_collection.details.before" })
export default CollectionSummary
