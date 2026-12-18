import { defineWidgetConfig } from "@medusajs/admin-sdk"
import type { AdminProduct, DetailWidgetProps } from "@medusajs/framework/types"
import { Button, Container, Heading, Text, toast } from "@medusajs/ui"
import { useQuery, useQueryClient } from "@tanstack/react-query"
import { useEffect, useState } from "react"
import { request } from "../lib/request"
import { RichEditor } from "../lib/rich-editor"

/** On a product: a longer description with headings and pictures, shown under Overview on the website. */
const ProductStory = ({ data: p }: DetailWidgetProps<AdminProduct>) => {
  const key = ["products", "etzin-story", p.id], client = useQueryClient(), { data, error } = useQuery({ queryKey: key, queryFn: () => request<{ body: string }>(`/admin/product-story/${p.id}`) })
  const [body, setBody] = useState<string | null>(null), [open, setOpen] = useState(false), [saving, setSaving] = useState(false)
  useEffect(() => { if (data && body === null) setBody(data.body) }, [data, body])
  const saved = data?.body ?? "", changed = body !== null && body !== saved
  const save = async () => {
    setSaving(true)
    try { const r = await request<{ body: string }>(`/admin/product-story/${p.id}`, { body: body ?? "" }); client.setQueryData(key, r); setBody(r.body); toast.success(r.body ? "Description saved. The website shows it in about a minute." : "Description removed.") }
    catch (e) { toast.error((e as Error).message) } finally { setSaving(false) }
  }
  return (
    <Container className="divide-y p-0">
      <div className="flex flex-wrap items-center justify-between gap-3 px-6 py-4">
        <div><Heading level="h2">Description with pictures</Heading><Text size="small" className="text-ui-fg-subtle">{saved ? "Shown on the product page under Overview." : "Add headings, pictures and lists. Shown on the product page under Overview."}</Text></div>
        {!open && <Button size="small" variant="secondary" disabled={!data} onClick={() => setOpen(true)}>{saved ? "Edit" : "Write one"}</Button>}
      </div>
      {error && <Text className="px-6 py-4">{(error as Error).message}</Text>}
      {open && body !== null && <div className="flex flex-col gap-3 px-6 py-4">
        <RichEditor label="Description" value={body} onChange={setBody} />
        <div className="flex justify-end gap-2">
          <Button size="small" variant="secondary" onClick={() => { setBody(saved); setOpen(false) }}>{changed ? "Discard changes" : "Close"}</Button>
          <Button size="small" isLoading={saving} disabled={!changed} onClick={save}>Save</Button>
        </div>
      </div>}
      {!open && saved && <div className="etz-rich max-h-48 overflow-hidden px-6 py-4 [mask-image:linear-gradient(#000_60%,transparent)]" dangerouslySetInnerHTML={{ __html: saved }} />}
    </Container>
  )
}

export const config = defineWidgetConfig({ zone: "product.details.after" })
export default ProductStory
