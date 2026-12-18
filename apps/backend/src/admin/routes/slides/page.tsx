import { defineRouteConfig } from "@medusajs/admin-sdk"
import { ArrowDownMini, ArrowUpMini, Photo } from "@medusajs/icons"
import { Button, Container, Heading, IconButton, StatusBadge, Switch, Text, toast, usePrompt } from "@medusajs/ui"
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query"
import { useState } from "react"
import { request } from "../../lib/request"
import { SlideForm } from "../../lib/slide-form"
import { day, KIND, type Slide, STATE } from "../../lib/slides"

const dates = (s: Slide) => (s.starts_on && s.ends_on ? `, ${day(s.starts_on)} to ${day(s.ends_on)}` : s.starts_on ? `, from ${day(s.starts_on)}` : s.ends_on ? `, until ${day(s.ends_on)}` : "")

const SlidesPage = () => {
  const client = useQueryClient(), ask = usePrompt(), [editing, setEditing] = useState<Slide | "new" | null>(null)
  const { data, error, isLoading } = useQuery({ queryKey: ["slides"], queryFn: () => request<{ slides: Slide[] }>("/admin/slides") })
  const refresh = () => client.invalidateQueries({ queryKey: ["slides"] })
  const act = useMutation({
    mutationFn: ({ path, body, method }: { path: string; body?: unknown; method?: string }) => request(`/admin/slides/${path}`, body, method),
    onSuccess: () => { toast.success("Saved") }, onError: (e) => { toast.error(e.message) }, onSettled: refresh,
  })
  const list = data?.slides ?? []
  const move = (i: number, d: number) => { const ids = list.map((s) => s.id); [ids[i], ids[i + d]] = [ids[i + d], ids[i]]; act.mutate({ path: "order", body: { ids } }) }
  const remove = async (s: Slide) => { if (await ask({ title: "Delete this slide?", description: `"${s.label}" will be removed from your homepage. To keep it for later, hide it instead.`, confirmText: "Delete", cancelText: "Cancel" })) act.mutate({ path: s.id, method: "DELETE" }) }
  return (
    <Container className="divide-y p-0">
      <div className="flex flex-wrap items-center justify-between gap-3 px-6 py-4">
        <div>
          <Heading>Slides</Heading>
          <Text size="small" className="text-ui-fg-subtle">The large slider at the top of your homepage. Changes appear on the website in about a minute.</Text>
        </div>
        <Button size="small" onClick={() => setEditing("new")}>Add slide</Button>
      </div>
      {error ? <Text className="px-6 py-8">{error.message}</Text> : isLoading ? <Text className="text-ui-fg-subtle px-6 py-8">Loading…</Text> : !list.length ? <Text className="text-ui-fg-subtle px-6 py-8">No slides yet. The homepage starts with your categories until you add one.</Text> : list.map((s, i) => {
        const photo = s.kind === "deals" ? null : s.image_url || s.product?.thumbnail
        return (
          <article key={s.id} className="flex flex-wrap items-center gap-4 px-6 py-4">
            <div className="flex flex-col">
              <IconButton size="small" variant="transparent" aria-label={`Move ${s.label} up`} disabled={!i || act.isPending} onClick={() => move(i, -1)}><ArrowUpMini /></IconButton>
              <IconButton size="small" variant="transparent" aria-label={`Move ${s.label} down`} disabled={i === list.length - 1 || act.isPending} onClick={() => move(i, 1)}><ArrowDownMini /></IconButton>
            </div>
            <span className="flex h-16 w-24 shrink-0 items-center justify-center overflow-hidden text-xs" style={{ background: s.tone === "cream" ? "#FBF4E4" : "#EDEEF0", color: "#16181D" }}>{photo ? <img src={photo} alt="" className="size-full object-contain" style={{ mixBlendMode: "multiply" }} /> : "Deals"}</span>
            <div className="min-w-48 flex-1">
              <div className="flex flex-wrap items-center gap-2"><Text weight="plus">{s.label}</Text><StatusBadge color={STATE[s.state].color}>{STATE[s.state].label}</StatusBadge></div>
              <Text size="small">{s.title}</Text>
              <Text size="small" className="text-ui-fg-subtle">{s.product?.title ?? KIND[s.kind].label}{dates(s)}</Text>
            </div>
            <div className="flex items-center gap-2">
              <Switch aria-label={`Show ${s.label} on the website`} checked={s.visible} disabled={act.isPending} onCheckedChange={(visible) => act.mutate({ path: s.id, body: { visible } })} />
              <Button size="small" variant="secondary" onClick={() => setEditing(s)}>Edit</Button>
              <Button size="small" variant="secondary" disabled={act.isPending} onClick={() => remove(s)}>Delete</Button>
            </div>
          </article>
        )
      })}
      {editing && <SlideForm slide={editing === "new" ? null : editing} onClose={() => setEditing(null)} onSaved={() => { setEditing(null); refresh() }} />}
    </Container>
  )
}

export const config = defineRouteConfig({ label: "Slides", icon: Photo, rank: 8 })
export default SlidesPage
