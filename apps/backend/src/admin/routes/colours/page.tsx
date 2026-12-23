import { defineRouteConfig } from "@medusajs/admin-sdk"
import { Swatch } from "@medusajs/icons"
import { Button, Container, Heading, Text, toast, usePrompt } from "@medusajs/ui"
import { useQuery, useQueryClient } from "@tanstack/react-query"
import { useEffect, useState } from "react"
import { Link } from "react-router-dom"
import { cleanDesign, SETS } from "../../../lib/design-options"
import { adminColours, loadBrand } from "../../lib/brand"
import { request } from "../../lib/request"

type Key = "primary" | "primary_dark" | "accent" | "tint" | "text" | "heading" | "button" | "admin_navy" | "admin_gold"
type Theme = Record<Key, string | null>
const DEFAULTS: Record<Key, string> = { primary: "#0B2674", primary_dark: "#071A52", accent: "#D3A148", tint: "#E9EDF6", text: "#151B2E", heading: "#0B2674", button: "#0B2674", admin_navy: "#0B2674", admin_gold: "#D3A148" }
const EMPTY = Object.fromEntries(Object.keys(DEFAULTS).map((k) => [k, null])) as Theme
const SITE: { key: Key; label: string; about: string }[] = [
  { key: "primary", label: "Main colour", about: "Links, prices, the top bar and anything not set below." },
  { key: "button", label: "Buttons", about: "Add to cart, Checkout and other main buttons." },
  { key: "heading", label: "Headings", about: "Page and section titles." },
  { key: "primary_dark", label: "Dark colour", about: "The footer, and buttons while pointed at." },
  { key: "accent", label: "Highlight", about: "Offer codes, badges and gold buttons." },
  { key: "tint", label: "Section background", about: "The shaded bands behind sections and the slider." },
  { key: "text", label: "Text", about: "Paragraphs and labels." },
]
const ADMIN: { key: Key; label: string; about: string }[] = [
  { key: "admin_navy", label: "Menu and buttons", about: "The side menu and main buttons in this admin." },
  { key: "admin_gold", label: "Highlight", about: "The marker on the open page and focus outlines." },
]
/** Ready-made sets. Each one passes the readability checks. */
const PRESETS: { name: string; t: Partial<Theme> }[] = [
  { name: "Etzin navy and gold", t: {} },
  { name: "Forest and brass", t: { primary: "#1F4D3A", primary_dark: "#12301F", button: "#1F4D3A", heading: "#1F4D3A", accent: "#C9A227", tint: "#E8EFEA", text: "#14211A", admin_navy: "#1F4D3A", admin_gold: "#C9A227" } },
  { name: "Charcoal and amber", t: { primary: "#2B2F36", primary_dark: "#16181C", button: "#2B2F36", heading: "#1E2126", accent: "#F2A93B", tint: "#EEEFF1", text: "#1A1C20", admin_navy: "#2B2F36", admin_gold: "#F2A93B" } },
  { name: "Teal and sand", t: { primary: "#0E5A63", primary_dark: "#073A40", button: "#0E5A63", heading: "#0E5A63", accent: "#E3B96B", tint: "#E6F0F0", text: "#132426", admin_navy: "#0E5A63", admin_gold: "#E3B96B" } },
]
const lum = (h: string) => { const c = [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16) / 255).map((v) => (v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4)); return 0.2126 * c[0] + 0.7152 * c[1] + 0.0722 * c[2] }
const contrast = (a: string, b: string) => { const [x, y] = [lum(a), lum(b)].sort((p, q) => q - p); return (x + 0.05) / (y + 0.05) }
const OK = /^#[0-9a-fA-F]{6}$/

const ColourRow = ({ k, label, about, value, onChange }: { k: Key; label: string; about: string; value: string | null; onChange: (v: string | null) => void }) => {
  const shown = value ?? DEFAULTS[k], [typed, setTyped] = useState(shown)
  useEffect(() => setTyped(shown), [shown])
  return (
    <div className="flex flex-wrap items-center gap-4 px-6 py-3">
      <input type="color" aria-label={`${label} colour`} value={shown.toLowerCase()} onChange={(e) => onChange(e.target.value.toUpperCase())} className="h-10 w-12 shrink-0 cursor-pointer border bg-transparent p-0.5" />
      <div className="min-w-48 flex-1"><Text weight="plus" size="small">{label}{!value && <span className="text-ui-fg-muted font-normal"> (built-in)</span>}</Text><Text size="xsmall" className="text-ui-fg-subtle">{about}</Text></div>
      <input aria-label={`${label} colour code`} value={typed} maxLength={7} onChange={(e) => { const v = e.target.value.trim(); setTyped(v); if (OK.test(v)) onChange(v.toUpperCase()) }} onBlur={() => setTyped(shown)}
        className={`h-8 w-24 border px-2 font-mono text-sm uppercase ${OK.test(typed) ? "" : "border-ui-border-error"}`} />
      <Button size="small" variant="transparent" disabled={!value} onClick={() => onChange(null)}>Reset</Button>
    </div>
  )
}

/** A small page of the website in the chosen colours. */
const Preview = ({ t }: { t: Record<Key, string> }) => (
  <div className="overflow-hidden border text-[13px]" style={{ color: t.text, background: "#fff" }}>
    <div className="px-4 py-1.5 text-center text-[11px]" style={{ background: t.primary, color: "#fff" }}>Use code <b style={{ color: t.accent }}>SAVE10</b> for 10% off</div>
    <div className="flex items-center justify-between border-b px-4 py-3"><b style={{ color: t.primary, fontSize: 16 }}>Your shop</b><span className="px-2.5 py-1 text-[11px]" style={{ border: `1px solid ${t.primary}`, color: t.primary }}>Search</span></div>
    <div className="grid grid-cols-[1.2fr_1fr] gap-4 px-4 py-6" style={{ background: t.tint }}>
      <div className="flex flex-col gap-2"><b style={{ color: t.heading, fontSize: 20, lineHeight: 1.15 }}>Three HDMI devices. One TV.</b><span>Switch between your console and laptop with one button.</span>
        <b style={{ color: t.primary, fontSize: 18 }}>₹2,069</b>
        <div className="flex gap-2"><span className="px-3 py-2 font-medium" style={{ background: t.button, color: "#fff" }}>Add to cart</span><span className="px-3 py-2 font-medium" style={{ background: t.accent, color: t.primary_dark }}>Shop deals</span></div></div>
      <div className="bg-white/60" />
    </div>
    <div className="flex flex-col gap-1 px-4 py-4"><b style={{ color: t.heading, fontSize: 16 }}>Shop By Category</b><span>HDMI and display, USB-C hubs, cables and audio.</span><span style={{ color: t.primary, textDecoration: "underline" }}>All products</span></div>
    <div className="px-4 py-3 text-[11px]" style={{ background: t.primary_dark, color: "#fff" }}>Footer · Help · Contact</div>
  </div>
)
const AdminPreview = ({ t }: { t: Record<Key, string> }) => (
  <div className="flex overflow-hidden border text-[12px]">
    <div className="flex w-36 flex-col gap-1 p-2" style={{ background: t.admin_navy, color: "#fff" }}>
      {["Home", "Orders", "Products"].map((x, i) => <span key={x} className="px-2 py-1" style={i === 1 ? { background: `color-mix(in srgb, ${t.admin_navy} 85%, #fff)`, boxShadow: `inset 3px 0 0 ${t.admin_gold}` } : undefined}>{x}</span>)}
    </div>
    <div className="flex flex-1 items-start justify-end bg-ui-bg-base p-3"><span className="px-2.5 py-1 font-medium" style={{ background: t.admin_navy, color: "#fff" }}>Save</span></div>
  </div>
)

/** Choose the website's and the admin's colours. */
const ColoursPage = () => {
  const client = useQueryClient(), prompt = usePrompt()
  const { data, error } = useQuery({ queryKey: ["menus"], queryFn: () => request<{ menus: Record<string, unknown> }>("/admin/menus") })
  const saved = ((data?.menus.theme as Theme | undefined) ?? EMPTY), [t, setT] = useState<Theme | null>(null), [busy, setBusy] = useState(false)
  useEffect(() => { if (data && !t) setT({ ...EMPTY, ...saved }) }, [data, t, saved])
  if (error) return <Container><Text>{(error as Error).message}</Text></Container>
  if (!t) return <Container><Text className="text-ui-fg-subtle">Loading…</Text></Container>
  const full = Object.fromEntries(Object.keys(DEFAULTS).map((k) => [k, t[k as Key] ?? DEFAULTS[k as Key]])) as Record<Key, string>
  const set = (k: Key, v: string | null) => setT({ ...t, [k]: v && v.toUpperCase() === DEFAULTS[k] ? null : v })
  const changed = JSON.stringify(t) !== JSON.stringify({ ...EMPTY, ...saved })
  const design = cleanDesign(data?.menus.design), other = design.set !== "shop" ? SETS.find((x) => x.value === design.set)?.name : null
  const warn = [
    contrast(full.button, "#FFFFFF") < 4.5 && "White text on buttons is hard to read.",
    contrast(full.primary, "#FFFFFF") < 4.5 && "White text on the main colour is hard to read.",
    contrast(full.heading, "#FFFFFF") < 4.5 && "Headings are hard to read on white.",
    contrast(full.text, "#FFFFFF") < 7 && "Text is too light to read comfortably.",
    contrast(full.accent, full.primary_dark) < 4.5 && "Highlight buttons are hard to read.",
    contrast(full.tint, full.text) < 7 && "Text on the section background is hard to read.",
    contrast(full.admin_navy, "#FFFFFF") < 4.5 && "The admin menu is hard to read.",
  ].filter(Boolean) as string[]
  const save = async () => {
    setBusy(true)
    try {
      await request("/admin/menus/theme", t)
      client.invalidateQueries({ queryKey: ["menus"] }); adminColours(t.admin_navy, t.admin_gold); loadBrand(true)
      toast.success("Colours saved. The website changes in about a minute.")
    } catch (e) { toast.error((e as Error).message) } finally { setBusy(false) }
  }
  const preset = async (p: Partial<Theme>) => { if (changed && !(await prompt({ title: "Replace your colours?", description: "Your unsaved changes on this page will be lost.", confirmText: "Replace", cancelText: "Keep mine" }))) return; setT({ ...EMPTY, ...p }) }
  return (
    <div className="flex flex-col gap-3">
      <Container className="flex flex-wrap items-center justify-between gap-3 px-6 py-4">
        <div><Heading>Colours</Heading><Text size="small" className="text-ui-fg-subtle">The colours of your website and this admin. Save to see them live.</Text></div>
        <div className="flex gap-2">
          {changed && <Button size="small" variant="secondary" onClick={() => setT({ ...EMPTY, ...saved })}>Undo changes</Button>}
          <Button size="small" isLoading={busy} disabled={!changed || warn.length > 0} onClick={save}>Save colours</Button>
        </div>
      </Container>
      <Container className="flex flex-wrap items-center gap-2 px-6 py-4">
        <Text size="small" weight="plus" className="mr-2">Start from</Text>
        {PRESETS.map((p) => { const c = { ...DEFAULTS, ...p.t } as Record<Key, string>; return (
          <button key={p.name} type="button" onClick={() => preset(p.t)} className="flex items-center gap-2 border px-3 py-1.5 text-sm hover:bg-ui-bg-base-hover focus-visible:shadow-borders-interactive-with-focus outline-none">
            <span className="flex">{[c.primary, c.accent, c.tint].map((x) => <i key={x} className="block h-4 w-4" style={{ background: x }} />)}</span>{p.name}
          </button>) })}
      </Container>
      {other && <Container className="px-6 py-3" role="status"><Text size="small">Your website is using “{other}”, chosen under <Link to="/design" className="underline">Design</Link>. To use the website colours on this page, pick “From the Colours page” there.</Text></Container>}
      {warn.length > 0 && <Container className="px-6 py-3" style={{ borderLeft: "3px solid var(--fg-error)" }} role="alert"><Text size="small" weight="plus">Fix these to save:</Text>{warn.map((w) => <Text key={w} size="small" className="text-ui-fg-subtle">{w}</Text>)}</Container>}
      <div className="grid gap-3 xl:grid-cols-[1fr_420px]">
        <div className="flex flex-col gap-3">
          <Container className="divide-y p-0"><div className="px-6 py-4"><Heading level="h2">Website</Heading></div>{SITE.map((r) => <ColourRow key={r.key} k={r.key} label={r.label} about={r.about} value={t[r.key]} onChange={(v) => set(r.key, v)} />)}</Container>
          <Container className="divide-y p-0"><div className="px-6 py-4"><Heading level="h2">Admin</Heading></div>{ADMIN.map((r) => <ColourRow key={r.key} k={r.key} label={r.label} about={r.about} value={t[r.key]} onChange={(v) => set(r.key, v)} />)}</Container>
        </div>
        <div className="flex flex-col gap-3 xl:sticky xl:top-3 xl:self-start">
          <Container className="flex flex-col gap-3 px-6 py-4"><Text size="small" weight="plus">Website preview</Text><Preview t={full} /></Container>
          <Container className="flex flex-col gap-3 px-6 py-4"><Text size="small" weight="plus">Admin preview</Text><AdminPreview t={full} /></Container>
        </div>
      </div>
    </div>
  )
}

export const config = defineRouteConfig({ label: "Colours", icon: Swatch, rank: 11 })
export default ColoursPage
