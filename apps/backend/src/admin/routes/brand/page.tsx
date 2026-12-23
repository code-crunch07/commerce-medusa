import { defineRouteConfig } from "@medusajs/admin-sdk"
import { Photo } from "@medusajs/icons"
import { Button, Container, Heading, Text, toast } from "@medusajs/ui"
import { useEffect, useRef, useState } from "react"
import fallback from "../../assets/etzin-logo.png"
import { type Brand, loadBrand, setIcon } from "../../lib/brand"
import { request, uploadPhoto } from "../../lib/request"

const SLOTS = [
  { key: "logo" as const, label: "Logo", about: "Shown at the top of the website and on the admin login page. Use a PNG with a transparent background, about 400 pixels wide.", types: ["image/png", "image/jpeg", "image/webp"], wrong: "Use a PNG, JPG or WebP picture.", accept: "image/png,image/jpeg,image/webp" },
  { key: "favicon" as const, label: "Browser icon", about: "The small picture on browser tabs and bookmarks, for the website and this admin. Use a square PNG, at least 192 by 192 pixels.", types: ["image/png", "image/x-icon", "image/vnd.microsoft.icon"], wrong: "Use a square PNG or ICO picture.", accept: "image/png,image/x-icon,.ico" },
]

/** Upload the shop's own logo and browser icon. Empty means the built-in Etzin ones. */
const BrandPage = () => {
  const [b, setB] = useState<Brand | null>(null), [busy, setBusy] = useState<string | null>(null), inputs = useRef<Record<string, HTMLInputElement | null>>({})
  useEffect(() => { loadBrand(true).then(setB) }, [])
  const save = async (key: keyof Brand, value: string | null, done: string) => {
    if (!b) return
    const next = { ...b, [key]: value }
    await request("/admin/menus/brand", { logo: next.logo, favicon: next.favicon })
    setB(next); loadBrand(true); if (key === "favicon") setIcon(value ?? "/favicon.ico")
    toast.success(done)
  }
  const upload = async (slot: typeof SLOTS[number], file?: File) => {
    if (!file) return
    setBusy(slot.key)
    try {
      if (slot.key === "favicon" && file.type === "image/png") {
        const bmp = await createImageBitmap(file), square = Math.abs(bmp.width - bmp.height) <= 2, big = bmp.width >= 48; bmp.close()
        if (!square) throw new Error("The browser icon must be square.")
        if (!big) throw new Error("The browser icon is too small. Use at least 48 by 48 pixels, best 192.")
      }
      await save(slot.key, await uploadPhoto(file, slot.types, slot.wrong), `${slot.label} saved. The website shows it in about a minute.`)
    } catch (e) { toast.error((e as Error).message) } finally { setBusy(null); const i = inputs.current[slot.key]; if (i) i.value = "" }
  }
  return (
    <Container className="divide-y p-0">
      <div className="px-6 py-4">
        <Heading>Logo and icon</Heading>
        <Text size="small" className="text-ui-fg-subtle">Your shop's logo and browser icon. Changes appear on the website in about a minute.</Text>
      </div>
      {!b ? <Text className="text-ui-fg-subtle px-6 py-8">Loading…</Text> : SLOTS.map((s) => {
        const own = b[s.key], shown = own ?? (s.key === "logo" && (b.name ?? "Etzin") === "Etzin" ? fallback : null)
        return (
          <article key={s.key} className="flex flex-wrap items-center gap-6 px-6 py-5">
            <div className={`flex shrink-0 items-center justify-center border bg-ui-bg-subtle ${s.key === "logo" ? "h-20 w-48 p-3" : "h-20 w-20 p-3"}`}>
              {shown ? <img src={shown} alt={`Current ${s.label.toLowerCase()}`} className="max-h-full max-w-full object-contain" /> : <Text size="small" className="text-ui-fg-muted">None</Text>}
            </div>
            <div className="min-w-56 flex-1">
              <Text weight="plus">{s.label}{!own && shown && <span className="text-ui-fg-muted font-normal"> (built-in)</span>}</Text>
              <Text size="small" className="text-ui-fg-subtle">{s.about}</Text>
            </div>
            <div className="flex gap-2">
              <input ref={(el) => { inputs.current[s.key] = el }} type="file" accept={s.accept} className="sr-only" aria-label={`Upload ${s.label.toLowerCase()}`} onChange={(e) => upload(s, e.target.files?.[0])} />
              <Button size="small" variant="secondary" isLoading={busy === s.key} onClick={() => inputs.current[s.key]?.click()}>{own ? "Replace" : "Upload"}</Button>
              {own && <Button size="small" variant="transparent" disabled={!!busy} onClick={() => save(s.key, null, `Back to the built-in ${s.label.toLowerCase()}.`).catch((e) => toast.error(e.message))}>Use built-in</Button>}
            </div>
          </article>
        )
      })}
    </Container>
  )
}

export const config = defineRouteConfig({ label: "Logo and icon", icon: Photo, rank: 11 })
export default BrandPage
