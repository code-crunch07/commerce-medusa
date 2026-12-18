import { defineRouteConfig } from "@medusajs/admin-sdk"
import { ArrowDownMini, ArrowUpMini, BuildingStorefront } from "@medusajs/icons"
import { Button, Container, Heading, IconButton, Select, StatusBadge, Switch, Text, toast, usePrompt } from "@medusajs/ui"
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query"
import { useState } from "react"
import type { PickedProduct } from "../../lib/fields"
import { nameOf, newSection, type Section, TYPE } from "../../lib/homepage"
import { request } from "../../lib/request"
import { SectionForm } from "../../lib/section-form"

const HomepagePage = () => {
  const client = useQueryClient(), ask = usePrompt(), [editing, setEditing] = useState<Section | null>(null)
  const { data, error, isLoading } = useQuery({ queryKey: ["homepage"], queryFn: () => request<{ sections: Section[]; products: PickedProduct[] }>("/admin/homepage") })
  const refresh = () => client.invalidateQueries({ queryKey: ["homepage"] })
  const act = useMutation({
    mutationFn: ({ path, body, method }: { path: string; body?: unknown; method?: string }) => request(`/admin/homepage/${path}`, body, method),
    onSuccess: () => { toast.success("Saved") }, onError: (e) => { toast.error(e.message) }, onSettled: refresh,
  })
  const list = data?.sections ?? []
  const move = (i: number, to: number) => { const ids = list.map((s) => s.id); ids.splice(to, 0, ...ids.splice(i, 1)); act.mutate({ path: "order", body: { ids } }) }
  const remove = async (s: Section) => { if (await ask({ title: "Delete this section?", description: `"${nameOf(s)}" will be removed from your homepage. To keep it for later, hide it instead.`, confirmText: "Delete", cancelText: "Cancel" })) act.mutate({ path: s.id, method: "DELETE" }) }
  return (
    <Container className="divide-y p-0">
      <div className="flex flex-wrap items-center justify-between gap-3 px-6 py-4">
        <div>
          <Heading>Homepage</Heading>
          <Text size="small" className="text-ui-fg-subtle">The sections below the slider, from top to bottom. Changes appear on the website in about a minute.</Text>
        </div>
        <div className="flex gap-2">
          <Button size="small" variant="secondary" onClick={() => setEditing(newSection("banners"))}>Add banners</Button>
          <Button size="small" variant="secondary" onClick={() => setEditing(newSection("products"))}>Add product row</Button>
        </div>
      </div>
      {error ? <Text className="px-6 py-8">{error.message}</Text> : isLoading ? <Text className="text-ui-fg-subtle px-6 py-8">Loading…</Text> : list.map((s, i) => {
        const name = nameOf(s)
        return (
          <article key={s.id} className="flex flex-wrap items-center gap-4 px-6 py-3">
            <div className="flex items-center gap-1">
              <div className="w-16">
                <Select size="small" value={String(i)} disabled={act.isPending} onValueChange={(v) => move(i, Number(v))}>
                  <Select.Trigger aria-label={`Position of ${name}`}><Select.Value /></Select.Trigger>
                  <Select.Content>{list.map((x, j) => <Select.Item key={x.id} value={String(j)}>{String(j + 1)}</Select.Item>)}</Select.Content>
                </Select>
              </div>
              <IconButton size="small" variant="transparent" aria-label={`Move ${name} up`} disabled={!i || act.isPending} onClick={() => move(i, i - 1)}><ArrowUpMini /></IconButton>
              <IconButton size="small" variant="transparent" aria-label={`Move ${name} down`} disabled={i === list.length - 1 || act.isPending} onClick={() => move(i, i + 1)}><ArrowDownMini /></IconButton>
            </div>
            <div className="min-w-48 flex-1">
              <div className="flex flex-wrap items-center gap-2"><Text weight="plus">{TYPE[s.type]?.label ?? s.type}</Text>{!s.visible && <StatusBadge color="grey">Hidden</StatusBadge>}</div>
              <Text size="small" className="text-ui-fg-subtle">{name}</Text>
            </div>
            <div className="flex items-center gap-2">
              <Switch aria-label={`Show ${name} on the website`} checked={s.visible} disabled={act.isPending} onCheckedChange={(visible) => act.mutate({ path: s.id, body: { visible } })} />
              <Button size="small" variant="secondary" onClick={() => setEditing(s)}>Edit</Button>
              {s.can_delete && <Button size="small" variant="secondary" disabled={act.isPending} onClick={() => remove(s)}>Delete</Button>}
            </div>
          </article>
        )
      })}
      {editing && <SectionForm section={editing} products={data?.products ?? []} onClose={() => setEditing(null)} onSaved={() => { setEditing(null); refresh() }} />}
    </Container>
  )
}

export const config = defineRouteConfig({ label: "Homepage", icon: BuildingStorefront, rank: 7 })
export default HomepagePage
