import { Button, FocusModal, Heading, Input, Label, Select, Switch, Text, Textarea, toast } from "@medusajs/ui"
import { useMutation, useQuery } from "@tanstack/react-query"
import { useState } from "react"
import { Field, PhotoField, type PickedProduct, ProductPicker, swap, Thumb, Tools } from "./fields"
import { type Banner, NEW_BANNER, type Section, type Settings, SOURCES, TYPE } from "./homepage"
import { request } from "./request"

type Known = Map<string, PickedProduct>
const Pick = ({ id, value, options, onChange }: { id: string; value: string; options: Record<string, string>; onChange: (v: string) => void }) => (
  <Select value={value} onValueChange={onChange}><Select.Trigger id={id}><Select.Value placeholder="Choose" /></Select.Trigger><Select.Content>{Object.entries(options).map(([k, v]) => <Select.Item key={k} value={k}>{v}</Select.Item>)}</Select.Content></Select>
)
const ProductList = ({ ids, known, learn, onChange }: { ids: string[]; known: Known; learn: (p: PickedProduct) => void; onChange: (ids: string[]) => void }) => (
  <div className="flex flex-col gap-3">
    {ids.length > 0 && <ul className="divide-y border border-ui-border-base">{ids.map((id, i) => { const p = known.get(id), name = p?.title ?? "Deleted product"; return <li key={id} className="flex items-center gap-3 p-2"><Thumb src={p?.thumbnail ?? null} /><Text size="small" className="min-w-0 flex-1">{name}</Text><Tools name={name} i={i} n={ids.length} onMove={(d) => onChange(swap(ids, i, d))} onRemove={() => onChange(ids.filter((x) => x !== id))} /></li> })}</ul>}
    {ids.length < 10 && <ProductPicker key={ids.length} id="se-products" value={null} onPick={(p) => { learn(p); if (!ids.includes(p.id)) onChange([...ids, p.id]) }} />}
  </div>
)

const BannerFields = ({ b, i, n, known, learn, set, onMove, onRemove }: { b: Banner; i: number; n: number; known: Known; learn: (p: PickedProduct) => void; set: (x: Partial<Banner>) => void; onMove: (d: number) => void; onRemove: () => void }) => {
  const id = (x: string) => `b${i}-${x}`, photo = b.image_url || (b.product_id ? known.get(b.product_id)?.thumbnail : null), code = b.kind === "code"
  return (
    <fieldset className="flex flex-col gap-4 border border-ui-border-base p-4">
      <div className="flex items-center justify-between"><Text weight="plus">Banner {i + 1}</Text>{n > 1 && <Tools name={`banner ${i + 1}`} i={i} n={n} onMove={onMove} onRemove={onRemove} />}</div>
      <div className="grid grid-cols-2 items-center gap-4 p-4" style={{ background: code ? "#D3A148" : b.tone === "cream" ? "#FBF4E4" : "#EDEEF0", color: "#16181D" }}>
        <div className="flex min-w-0 flex-col gap-1 break-words"><b style={{ color: "#0B2674", fontSize: 18, lineHeight: 1.2 }}>{b.title || "Headline"}</b><span className="text-sm">{b.text}</span><b className="text-sm" style={{ color: "#0B2674" }}>{code ? b.code || "CODE" : b.button}</b></div>
        {!code && photo && <img src={photo} alt="" className="max-h-28 w-full object-contain" style={{ mixBlendMode: "multiply" }} />}
      </div>
      <Field id={id("kind")} label="What is it for?"><Pick id={id("kind")} value={b.kind} options={{ link: "Send customers to a page", code: "Show an offer code" }} onChange={(v) => set({ kind: v as Banner["kind"] })} /></Field>
      <Field id={id("title")} label="Headline"><Input id={id("title")} maxLength={60} value={b.title} onChange={(e) => set({ title: e.target.value })} /></Field>
      <Field id={id("text")} label="Text (optional)"><Input id={id("text")} maxLength={140} value={b.text} onChange={(e) => set({ text: e.target.value })} /></Field>
      {code ? <Field id={id("code")} label="Offer code" hint="It must be an active code under Promotions."><Input id={id("code")} maxLength={40} value={b.code ?? ""} onChange={(e) => set({ code: e.target.value })} /></Field> : <>
        <div className="grid gap-4 sm:grid-cols-2">
          <Field id={id("button")} label="Link text"><Input id={id("button")} maxLength={30} value={b.button} onChange={(e) => set({ button: e.target.value })} /></Field>
          <Field id={id("link")} label="Link" hint="A page on your site, such as /deals"><Input id={id("link")} placeholder="/deals" value={b.link ?? ""} onChange={(e) => set({ link: e.target.value })} /></Field>
        </div>
        <Field id={id("tone")} label="Background"><Pick id={id("tone")} value={b.tone} options={{ grey: "Light grey", cream: "Cream" }} onChange={(v) => set({ tone: v as Banner["tone"] })} /></Field>
        {!b.image_url && <Field id={id("product")} label="Photo from a product"><ProductPicker id={id("product")} value={b.product_id ? known.get(b.product_id) ?? null : null} onPick={(p) => { learn(p); set({ product_id: p.id }) }} /></Field>}
        <PhotoField id={id("photo")} label="Or your own photo" value={b.image_url} onChange={(image_url) => set({ image_url })} />
      </>}
    </fieldset>
  )
}

export const SectionForm = ({ section, products, onClose, onSaved }: { section: Section; products: PickedProduct[]; onClose: () => void; onSaved: () => void }) => {
  const [f, setF] = useState(section), [known, setKnown] = useState<Known>(() => new Map(products.map((p) => [p.id, p]))), x = f.settings, t = TYPE[f.type]
  const learn = (p: PickedProduct) => setKnown((o) => new Map(o).set(p.id, p)), set = (s: Partial<Settings>) => setF((o) => ({ ...o, settings: { ...o.settings, ...s } }))
  const setBanner = (i: number, b: Partial<Banner>) => setF((o) => ({ ...o, settings: { ...o.settings, banners: o.settings.banners!.map((y, j) => (j === i ? { ...y, ...b } : y)) } }))
  const { data: cats } = useQuery({ queryKey: ["section-categories"], queryFn: () => request<{ product_categories: { handle: string; name: string }[] }>("/admin/product-categories?parent_category_id=null&limit=100&fields=handle,name"), enabled: f.type === "products" })
  const save = useMutation({
    mutationFn: () => request(`/admin/homepage${f.id ? `/${f.id}` : ""}`, { ...(f.id ? {} : { type: f.type }), title: f.title, text: f.text, visible: f.visible, settings: x }),
    onSuccess: () => { toast.success("Section saved"); onSaved() }, onError: (e) => { toast.error(e.message) },
  })
  return (
    <FocusModal open onOpenChange={(o) => { if (!o) onClose() }}>
      <FocusModal.Content>
        <form className="flex h-full flex-col overflow-hidden" onSubmit={(e) => { e.preventDefault(); if (!save.isPending) save.mutate() }}>
          <FocusModal.Header />
          <FocusModal.Body className="overflow-y-auto">
            <div className="mx-auto flex w-full max-w-[720px] flex-col gap-y-6 px-6 py-10">
              <div><FocusModal.Title asChild><Heading>{f.id ? t.label : `Add ${t.label.toLowerCase()}`}</Heading></FocusModal.Title><FocusModal.Description className="text-ui-fg-subtle">{t.about}</FocusModal.Description></div>
              {!x.items && !x.banners && <Field id="se-title" label="Heading"><Input id="se-title" maxLength={80} value={f.title} onChange={(e) => setF({ ...f, title: e.target.value })} /></Field>}
              {t.text && <Field id="se-text" label="Text (optional)"><Textarea id="se-text" rows={2} maxLength={200} value={f.text} onChange={(e) => setF({ ...f, text: e.target.value })} /></Field>}
              {x.items?.map((it, i) => (
                <div key={i} className="grid gap-4 sm:grid-cols-2">
                  <Field id={`i${i}-a`} label={`Promise ${i + 1}`}><Input id={`i${i}-a`} maxLength={30} value={it.title} onChange={(e) => set({ items: x.items!.map((y, j) => (j === i ? { ...y, title: e.target.value } : y)) })} /></Field>
                  <Field id={`i${i}-b`} label="Detail"><Input id={`i${i}-b`} maxLength={50} value={it.text} onChange={(e) => set({ items: x.items!.map((y, j) => (j === i ? { ...y, text: e.target.value } : y)) })} /></Field>
                </div>
              ))}
              {f.type === "products" && <Field id="se-source" label="Which products?"><Pick id="se-source" value={x.source!} options={SOURCES} onChange={(source) => set({ source })} /></Field>}
              {f.type === "products" && x.source === "category" && <Field id="se-cat" label="Category"><Pick id="se-cat" value={x.category ?? ""} options={Object.fromEntries((cats?.product_categories ?? []).map((c) => [c.handle, c.name]))} onChange={(category) => set({ category })} /></Field>}
              {x.product_ids && (f.type !== "products" || x.source === "picked") && (
                <Field id="se-products" label={f.type === "products" ? "Products" : "Products (optional)"} hint={f.type === "products" ? "Up to 10, five per row. Products that are sold out or have no photo are skipped." : "Leave empty to choose them automatically. Products that are sold out or have no photo are skipped."}>
                  <ProductList ids={x.product_ids} known={known} learn={learn} onChange={(product_ids) => set({ product_ids })} />
                </Field>
              )}
              {f.type === "products" && <div className="grid gap-6 sm:grid-cols-2">
                <Field id="se-button" label="Button text (optional)"><Input id="se-button" maxLength={24} value={x.button ?? ""} onChange={(e) => set({ button: e.target.value })} /></Field>
                <Field id="se-link" label="Button link" hint="A page on your site, such as /deals"><Input id="se-link" placeholder="/deals" value={x.link ?? ""} onChange={(e) => set({ link: e.target.value })} /></Field>
                <Field id="se-bg" label="Background"><Pick id="se-bg" value={x.background!} options={{ white: "White", grey: "Light grey", cream: "Cream" }} onChange={(background) => set({ background })} /></Field>
              </div>}
              {x.banners?.map((b, i) => <BannerFields key={i} b={b} i={i} n={x.banners!.length} known={known} learn={learn} set={(y) => setBanner(i, y)} onMove={(d) => set({ banners: swap(x.banners!, i, d) })} onRemove={() => set({ banners: x.banners!.filter((_, j) => j !== i) })} />)}
              {x.banners && x.banners.length < 3 && <Button type="button" size="small" variant="secondary" className="self-start" onClick={() => set({ banners: [...x.banners!, { ...NEW_BANNER }] })}>Add another banner</Button>}
              <div className="flex items-center gap-3"><Switch id="se-visible" checked={f.visible} onCheckedChange={(visible) => setF({ ...f, visible })} /><Label htmlFor="se-visible" size="small" weight="plus">Show on the website</Label></div>
            </div>
          </FocusModal.Body>
          <FocusModal.Footer>
            <Button type="button" size="small" variant="secondary" onClick={onClose}>Cancel</Button>
            <Button type="submit" size="small" isLoading={save.isPending}>Save</Button>
          </FocusModal.Footer>
        </form>
      </FocusModal.Content>
    </FocusModal>
  )
}
