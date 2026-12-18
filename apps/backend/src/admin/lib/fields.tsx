import { ArrowDownMini, ArrowUpMini, XMarkMini } from "@medusajs/icons"
import { Button, Container, Heading, IconButton, Input, Label, Text, toast } from "@medusajs/ui"
import { keepPreviousData, useMutation, useQuery } from "@tanstack/react-query"
import { type ReactNode, useState } from "react"
import { request, uploadPhoto } from "./request"

export type PickedProduct = { id: string; title: string; thumbnail: string | null }

export const Field = ({ id, label, hint, children }: { id: string; label: string; hint?: string; children: ReactNode }) => (
  <div className="flex flex-col gap-y-1.5">
    <Label htmlFor={id} size="small" weight="plus">{label}</Label>
    {children}
    {hint && <Text size="small" className="text-ui-fg-subtle">{hint}</Text>}
  </div>
)
/** A titled box on a page with a form. */
export const Part = ({ title, text, children }: { title: string; text?: string; children: ReactNode }) => <Container className="p-0"><div className="border-b px-6 py-4"><Heading level="h2">{title}</Heading>{text && <Text size="small" className="text-ui-fg-subtle">{text}</Text>}</div><div className="flex flex-col gap-5 px-6 py-5">{children}</div></Container>
export const Thumb = ({ src }: { src: string | null }) => <span className="flex size-10 shrink-0 items-center justify-center overflow-hidden border border-ui-border-base bg-white">{src && <img src={src} alt="" className="size-full object-contain" />}</span>

export const ProductPicker = ({ id, value, onPick }: { id: string; value: PickedProduct | null; onPick: (p: PickedProduct) => void }) => {
  const [open, setOpen] = useState(!value), [q, setQ] = useState("")
  const params = new URLSearchParams({ limit: "6", fields: "id,title,thumbnail", "status[]": "published", ...(q.trim() ? { q: q.trim() } : {}) }).toString()
  const { data, error } = useQuery({ queryKey: ["slide-products", params], queryFn: () => request<{ products: PickedProduct[] }>(`/admin/products?${params}`), enabled: open, placeholderData: keepPreviousData })
  if (!open && value) return (
    <div className="flex items-center gap-3"><Thumb src={value.thumbnail} /><Text size="small" className="min-w-0 flex-1">{value.title}</Text><Button type="button" size="small" variant="secondary" onClick={() => setOpen(true)}>Change</Button></div>
  )
  return (
    <div className="flex flex-col gap-2">
      <Input id={id} type="search" placeholder="Search products" value={q} onChange={(e) => setQ(e.target.value)} />
      {error ? <Text size="small">{error.message}</Text> : data && !data.products.length ? <Text size="small" className="text-ui-fg-subtle">No products match.</Text> : (
        <ul className="divide-y border border-ui-border-base">
          {data?.products.map((p) => (
            <li key={p.id}><button type="button" className="flex w-full items-center gap-3 p-2 text-left hover:bg-ui-bg-base-hover focus-visible:bg-ui-bg-base-hover" onClick={() => { onPick(p); setOpen(false); setQ("") }}><Thumb src={p.thumbnail} /><Text size="small">{p.title}</Text></button></li>
          ))}
        </ul>
      )}
    </div>
  )
}

/** Uploads a photo and gives back its address. */
export const PhotoField = ({ id, label, value, onChange, hint = "JPG, PNG or WebP, up to 5 MB. A product on a white background looks best." }: { id: string; label: string; value: string | null; onChange: (url: string | null) => void; hint?: string }) => {
  const upload = useMutation({ mutationFn: (f: File) => uploadPhoto(f), onSuccess: onChange, onError: (e) => toast.error(e.message) })
  return (
    <Field id={id} label={label} hint={hint}>
      <input id={id} type="file" accept="image/jpeg,image/png,image/webp" className="text-sm" disabled={upload.isPending} onChange={(e) => { const x = e.target.files?.[0]; if (x) upload.mutate(x); e.target.value = "" }} />
      {upload.isPending ? <Text size="small">Uploading…</Text> : value && <div className="flex items-center gap-3"><Thumb src={value} /><Button type="button" size="small" variant="secondary" onClick={() => onChange(null)}>Remove photo</Button></div>}
    </Field>
  )
}

/** Swaps item i with the one d places on. */
export const swap = <T,>(l: T[], i: number, d: number) => { const o = [...l]; [o[i], o[i + d]] = [o[i + d], o[i]]; return o }
/** Up, down and remove buttons for one item of a list. */
export const Tools = ({ name, i, n, onMove, onRemove }: { name: string; i: number; n: number; onMove: (d: number) => void; onRemove?: () => void }) => (
  <div className="flex shrink-0">
    <IconButton type="button" size="small" variant="transparent" aria-label={`Move ${name} up`} disabled={!i} onClick={() => onMove(-1)}><ArrowUpMini /></IconButton>
    <IconButton type="button" size="small" variant="transparent" aria-label={`Move ${name} down`} disabled={i === n - 1} onClick={() => onMove(1)}><ArrowDownMini /></IconButton>
    {onRemove && <IconButton type="button" size="small" variant="transparent" aria-label={`Remove ${name}`} onClick={onRemove}><XMarkMini /></IconButton>}
  </div>
)
