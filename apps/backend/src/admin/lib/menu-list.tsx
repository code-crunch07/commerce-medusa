import { Button, Container, Heading, Text } from "@medusajs/ui"
import { useQuery, useQueryClient } from "@tanstack/react-query"
import { useState } from "react"
import { MenuForm } from "./menu-form"
import { type Key, MENU, type MenuData, summary } from "./menus"
import { request } from "./request"

/** A list of editable parts of the website, each opening its own form. */
export const MenuList = ({ title, about, keys }: { title: string; about: string; keys: Key[] }) => {
  const client = useQueryClient(), [editing, setEditing] = useState<Key | null>(null)
  const { data, error } = useQuery({ queryKey: ["menus"], queryFn: () => request<MenuData>("/admin/menus") })
  return (
    <Container className="divide-y p-0">
      <div className="px-6 py-4">
        <Heading>{title}</Heading>
        <Text size="small" className="text-ui-fg-subtle">{about} Changes appear on the website in about a minute.</Text>
      </div>
      {error ? <Text className="px-6 py-8">{error.message}</Text> : !data ? <Text className="text-ui-fg-subtle px-6 py-8">Loading…</Text> : keys.filter((k) => data.menus[k]).map((k) => (
        <article key={k} className="flex flex-wrap items-center gap-4 px-6 py-4">
          <div className="min-w-48 flex-1"><Text weight="plus">{MENU[k].label}</Text><Text size="small" className="text-ui-fg-subtle">{summary(data.menus, k)}</Text></div>
          <Button size="small" variant="secondary" aria-label={`Edit ${MENU[k].label}`} onClick={() => setEditing(k)}>Edit</Button>
        </article>
      ))}
      {editing && data && <MenuForm menu={editing} data={data} onClose={() => setEditing(null)} onSaved={() => { setEditing(null); client.invalidateQueries({ queryKey: ["menus"] }) }} />}
    </Container>
  )
}
