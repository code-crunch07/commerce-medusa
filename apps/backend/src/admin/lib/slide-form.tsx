import { Button, FocusModal, Heading, Input, Label, Select, Switch, Textarea, toast } from "@medusajs/ui"
import { useMutation } from "@tanstack/react-query"
import { useState } from "react"
import { Field, PhotoField, type PickedProduct, ProductPicker } from "./fields"
import { request } from "./request"
import { KIND, type Kind, NEW_SLIDE, type Slide, type SlideFields } from "./slides"

/** Rough picture of the slide. The website adds the live price and its own fonts. */
const Preview = ({ f, product }: { f: SlideFields; product: PickedProduct | null }) => {
  if (f.kind === "banner") {
    const ink = f.ink === "light" ? "#fff" : "#0B2674"
    return (
      <div className="relative flex aspect-[1920/720] items-center overflow-hidden bg-ui-bg-subtle" style={{ justifyContent: f.overlay === "center" ? "center" : "flex-start", textAlign: f.overlay === "center" ? "center" : "left" }}>
        {f.image_url ? <img src={f.image_url} alt="" className="absolute inset-0 h-full w-full object-cover" /> : <span className="w-full text-center text-sm">Wide picture</span>}
        {f.overlay !== "none" && <div className="relative flex max-w-[55%] flex-col gap-2 p-6" style={{ color: ink, alignItems: f.overlay === "center" ? "center" : "flex-start" }}>
          <b style={{ fontSize: 22, lineHeight: 1.15 }}>{f.title || "Headline"}</b>{f.text && <span className="text-sm">{f.text}</span>}
          <span className="mt-1 px-3 py-2 text-sm font-medium" style={{ background: f.ink === "light" ? "#fff" : "#0B2674", color: f.ink === "light" ? "#0B2674" : "#fff" }}>{f.button || "Button"}</span>
        </div>}
      </div>
    )
  }
  const photo = f.kind === "deals" ? null : f.image_url || (f.kind === "product" ? product?.thumbnail : null), cream = f.tone === "cream"
  return (
    <div className="grid min-h-56 grid-cols-2 items-center gap-4 p-6" style={{ background: cream ? "#FBF4E4" : "#EDEEF0", color: "#16181D" }}>
      <div className="flex min-w-0 flex-col gap-2 break-words">
        <b style={{ color: "#0B2674", fontSize: 22, lineHeight: 1.15 }}>{f.title.replace("{count}", "99") || "Headline"}</b>
        {f.text && <span className="text-sm">{f.text}</span>}
        {f.points.filter((p) => p.trim()).map((p, i) => <span key={i} className="text-sm">✓ {p}</span>)}
        {f.kind === "product" && <b className="text-sm">Price from the product</b>}
        <span className="mt-1 self-start px-3 py-2 text-sm font-medium" style={{ background: "#0B2674", color: "#fff" }}>{f.button || "Button"}</span>
      </div>
      {photo ? <img src={photo} alt="" className="max-h-48 w-full object-contain" style={{ mixBlendMode: "multiply" }} /> : <span className="text-center text-sm">{f.kind === "deals" ? "Photos of your three biggest savings" : "Photo"}</span>}
    </div>
  )
}

export const SlideForm = ({ slide, onClose, onSaved }: { slide: Slide | null; onClose: () => void; onSaved: () => void }) => {
  const [f, setF] = useState<SlideFields>(() => { if (!slide) return NEW_SLIDE; const { id: _i, state: _s, product: _p, ...rest } = slide; return rest })
  const [product, setProduct] = useState(slide?.product ?? null)
  const set = (x: Partial<SlideFields>) => setF((o) => ({ ...o, ...x }))
  const save = useMutation({
    mutationFn: () => {
      const { kind, label, title, text, points, tone, visible, product_id, image_url, mobile_image_url, overlay, ink, link, button, starts_on, ends_on } = f
      return request(`/admin/slides${slide ? `/${slide.id}` : ""}`, { kind, label, title, text, points, tone, visible, product_id, image_url, mobile_image_url, overlay, ink, link, button: button || "Shop now", starts_on, ends_on })
    },
    onSuccess: () => { toast.success("Slide saved"); onSaved() },
    onError: (e) => toast.error(e.message),
  })
  const kind = (k: Kind) => set({ kind: k, button: ["", "View product", "Shop deals", "Shop now"].includes(f.button) ? { product: "View product", deals: "Shop deals", image: "Shop now", banner: "Shop now" }[k] : f.button, link: k === "deals" ? f.link || "/deals" : f.link })
  const busy = save.isPending
  return (
    <FocusModal open onOpenChange={(o) => { if (!o) onClose() }}>
      <FocusModal.Content>
        <form className="flex h-full flex-col overflow-hidden" onSubmit={(e) => { e.preventDefault(); if (!busy) save.mutate() }}>
          <FocusModal.Header />
          <FocusModal.Body className="overflow-y-auto">
            <div className="mx-auto flex w-full max-w-[720px] flex-col gap-y-6 px-6 py-10">
              <div><FocusModal.Title asChild><Heading>{slide ? "Edit slide" : "Add a slide"}</Heading></FocusModal.Title><FocusModal.Description className="sr-only">Homepage slide details</FocusModal.Description></div>
              <Preview f={f} product={product} />
              <Field id="sl-kind" label="What does it show?" hint={KIND[f.kind].hint}>
                <Select value={f.kind} onValueChange={(v) => kind(v as Kind)}>
                  <Select.Trigger id="sl-kind"><Select.Value /></Select.Trigger>
                  <Select.Content>{(Object.keys(KIND) as Kind[]).map((k) => <Select.Item key={k} value={k}>{KIND[k].label}</Select.Item>)}</Select.Content>
                </Select>
              </Field>
              {f.kind === "product" && <Field id="sl-product" label="Product" hint="The slide is skipped while the product is sold out."><ProductPicker id="sl-product" value={product} onPick={(p) => { setProduct(p); set({ product_id: p.id }) }} /></Field>}
              {f.kind === "banner" && <>
                <PhotoField id="sl-wide" label="Wide picture" hint="For computers. 1920 by 720 pixels works best. Keep important parts away from the edges." value={f.image_url} onChange={(image_url) => set({ image_url })} />
                <PhotoField id="sl-tall" label="Picture for phones (optional)" hint="900 by 1100 pixels works best. Without one, phones show the middle of the wide picture." value={f.mobile_image_url} onChange={(mobile_image_url) => set({ mobile_image_url })} />
                <div className="grid gap-6 sm:grid-cols-2">
                  <Field id="sl-overlay" label="Text on the picture" hint="Choose None if the picture already has its own words.">
                    <Select value={f.overlay} onValueChange={(v) => set({ overlay: v as SlideFields["overlay"] })}>
                      <Select.Trigger id="sl-overlay"><Select.Value /></Select.Trigger>
                      <Select.Content><Select.Item value="none">None</Select.Item><Select.Item value="left">On the left</Select.Item><Select.Item value="center">In the middle</Select.Item></Select.Content>
                    </Select>
                  </Field>
                  {f.overlay !== "none" && <Field id="sl-ink" label="Text colour">
                    <Select value={f.ink} onValueChange={(v) => set({ ink: v as SlideFields["ink"] })}>
                      <Select.Trigger id="sl-ink"><Select.Value /></Select.Trigger>
                      <Select.Content><Select.Item value="dark">Dark, for light pictures</Select.Item><Select.Item value="light">White, for dark pictures</Select.Item></Select.Content>
                    </Select>
                  </Field>}
                </div>
              </>}
              {f.kind !== "deals" && f.kind !== "banner" && (
                <PhotoField id="sl-photo" label={f.kind === "product" ? "Different photo (optional)" : "Photo"} value={f.image_url} onChange={(image_url) => set({ image_url })} />
              )}
              <Field id="sl-title" label={f.kind === "banner" && f.overlay === "none" ? "What the picture shows" : "Headline"} hint={f.kind === "deals" ? "Write {count} where the number of products at 40% off or more should appear." : f.kind === "banner" && f.overlay === "none" ? "Not shown. Read aloud for people who cannot see the picture, and used by Google." : undefined}><Input id="sl-title" maxLength={80} value={f.title} onChange={(e) => set({ title: e.target.value })} /></Field>
              {!(f.kind === "banner" && f.overlay === "none") && <Field id="sl-text" label="Text (optional)"><Textarea id="sl-text" rows={2} maxLength={160} value={f.text} onChange={(e) => set({ text: e.target.value })} /></Field>}
              {f.kind !== "banner" && <Field id="sl-p0" label="Short points (optional)" hint="Up to 3, shown with a tick.">
                {[0, 1, 2].map((i) => <Input key={i} id={`sl-p${i}`} aria-label={`Point ${i + 1}`} maxLength={50} value={f.points[i] ?? ""} onChange={(e) => set({ points: [0, 1, 2].map((j) => (j === i ? e.target.value : f.points[j] ?? "")) })} />)}
              </Field>}
              <div className="grid gap-6 sm:grid-cols-2">
                {!(f.kind === "banner" && f.overlay === "none") && <Field id="sl-button" label="Button text"><Input id="sl-button" maxLength={24} value={f.button} onChange={(e) => set({ button: e.target.value })} /></Field>}
                {f.kind !== "product" && <Field id="sl-link" label={f.kind === "banner" ? "Link" : "Button link"} hint="A page on your site, such as /deals"><Input id="sl-link" placeholder="/deals" value={f.link ?? ""} onChange={(e) => set({ link: e.target.value })} /></Field>}
                <Field id="sl-label" label="Short name" hint="Shown under the slider, such as USB-C hub."><Input id="sl-label" maxLength={20} value={f.label} onChange={(e) => set({ label: e.target.value })} /></Field>
                {f.kind !== "banner" && <Field id="sl-tone" label="Background">
                  <Select value={f.tone} onValueChange={(v) => set({ tone: v as SlideFields["tone"] })}>
                    <Select.Trigger id="sl-tone"><Select.Value /></Select.Trigger>
                    <Select.Content><Select.Item value="grey">Light grey</Select.Item><Select.Item value="cream">Cream</Select.Item></Select.Content>
                  </Select>
                </Field>}
                <Field id="sl-from" label="First day (optional)"><Input id="sl-from" type="date" value={f.starts_on ?? ""} onChange={(e) => set({ starts_on: e.target.value || null })} /></Field>
                <Field id="sl-to" label="Last day (optional)" hint="The slide hides itself after this day."><Input id="sl-to" type="date" value={f.ends_on ?? ""} onChange={(e) => set({ ends_on: e.target.value || null })} /></Field>
              </div>
              <div className="flex items-center gap-3"><Switch id="sl-visible" checked={f.visible} onCheckedChange={(visible) => set({ visible })} /><Label htmlFor="sl-visible" size="small" weight="plus">Show on the website</Label></div>
            </div>
          </FocusModal.Body>
          <FocusModal.Footer>
            <Button type="button" size="small" variant="secondary" onClick={onClose}>Cancel</Button>
            <Button type="submit" size="small" isLoading={save.isPending} disabled={busy}>Save</Button>
          </FocusModal.Footer>
        </form>
      </FocusModal.Content>
    </FocusModal>
  )
}
