import { Button, FocusModal, Heading, Input, Label, Select, Switch, Text, Textarea, toast } from "@medusajs/ui"
import { useMutation } from "@tanstack/react-query"
import { useState } from "react"
import { Field, type PickedProduct, ProductPicker, swap, Tools } from "./fields"
import { type CatItem, type Hours, type Key, MENU, type MenuData, type MenuLink, type Menus, PAGES, SHOP_TYPES, typesOf } from "./menus"
import { request } from "./request"

const Links = ({ id, title, hint, value, max, onChange }: { id: string; title: string; hint?: string; value: MenuLink[]; max: number; onChange: (l: MenuLink[]) => void }) => {
  const set = (i: number, x: Partial<MenuLink>) => onChange(value.map((l, j) => (j === i ? { ...l, ...x } : l)))
  return (
    <div className="flex flex-col gap-2">
      <div><Text size="small" weight="plus">{title}</Text>{hint && <Text size="small" className="text-ui-fg-subtle">{hint}</Text>}</div>
      {value.length > 0 && <ul className="divide-y border border-ui-border-base">{value.map((l, i) => {
        const name = l.label || `link ${i + 1}`
        return (
          <li key={i} className="flex flex-wrap items-center gap-2 p-2">
            <Switch aria-label={`Show ${name}`} checked={l.visible} onCheckedChange={(visible) => set(i, { visible })} />
            <div className="min-w-32 flex-1"><Input id={`${id}-${i}-label`} aria-label={`Name of link ${i + 1}`} placeholder="Name" maxLength={30} value={l.label} onChange={(e) => set(i, { label: e.target.value })} /></div>
            <div className="min-w-40 flex-[2]"><Input id={`${id}-${i}-url`} aria-label={`Address of ${name}`} placeholder="/deals or https://" list="site-pages" maxLength={500} value={l.url ?? ""} onChange={(e) => set(i, { url: e.target.value })} /></div>
            <Tools name={name} i={i} n={value.length} onMove={(d) => onChange(swap(value, i, d))} onRemove={() => onChange(value.filter((_, j) => j !== i))} />
          </li>
        )
      })}</ul>}
      {value.length < max && <Button type="button" size="small" variant="secondary" className="self-start" onClick={() => onChange([...value, { label: "", url: "", visible: true }])}>Add link</Button>}
    </div>
  )
}

const Categories = ({ data, items, onChange }: { data: MenuData; items: CatItem[]; onChange: (l: CatItem[]) => void }) => {
  const [open, setOpen] = useState(""), [known, setKnown] = useState(() => new Map(data.products.map((p) => [p.id, p])))
  const set = (i: number, x: Partial<CatItem>) => onChange(items.map((c, j) => (j === i ? { ...c, ...x } : c)))
  const pick = (i: number, p: PickedProduct) => { setKnown((o) => new Map(o).set(p.id, p)); set(i, { product_id: p.id }) }
  return (
    <div className="flex flex-col gap-3">
      <Text size="small" className="text-ui-fg-subtle">“Main bar” puts a category in the bar with its own mega menu, up to 6, using the name you type here. All categories and the phone menu use the full category name. Hiding a category removes it from the menus only, so its page still works.</Text>
      <ul className="divide-y border border-ui-border-base">{items.map((c, i) => {
        const cat = data.categories.find((x) => x.handle === c.handle), types = typesOf(cat, c), mine = open === c.handle
        return (
          <li key={c.handle} className="flex flex-col gap-4 p-3">
            <div className="flex flex-wrap items-center gap-3">
              <Switch aria-label={`Show ${c.label}`} checked={c.visible} onCheckedChange={(visible) => set(i, { visible })} />
              <div className="min-w-36 flex-1"><Input id={`c-${c.handle}`} aria-label={`Menu name of ${cat?.name}`} maxLength={24} value={c.label} onChange={(e) => set(i, { label: e.target.value })} /></div>
              <label className="flex items-center gap-2 text-sm"><input type="checkbox" checked={c.bar} disabled={!c.visible} onChange={(e) => set(i, { bar: e.target.checked })} />Main bar</label>
              <Button type="button" size="small" variant="secondary" aria-expanded={mine} onClick={() => setOpen(mine ? "" : c.handle)}>{mine ? "Close" : "Mega menu"}</Button>
              <Tools name={c.label} i={i} n={items.length} onMove={(d) => onChange(swap(items, i, d))} />
            </div>
            {mine && (
              <div className="flex flex-col gap-4 border-t border-ui-border-base pt-4">
                <div className="flex flex-col gap-2">
                  <Text size="small" weight="plus">Product types in this panel</Text>
                  <Text size="small" className="text-ui-fg-subtle">{c.type_order.length ? "In the order you chose." : "Largest first, until you move one."} Names come from Products, then Categories.</Text>
                  {c.type_order.length > 0 && <Button type="button" size="small" variant="secondary" className="self-start" onClick={() => set(i, { type_order: [] })}>Back to largest first</Button>}
                  <ul className="divide-y border border-ui-border-base">{types.map((t, j) => (
                    <li key={t} className="flex items-center gap-3 px-3 py-1.5">
                      <Switch size="small" aria-label={`Show ${t}`} checked={!c.hidden_types.includes(t)} onCheckedChange={(on) => set(i, { hidden_types: on ? c.hidden_types.filter((x) => x !== t) : [...c.hidden_types, t] })} />
                      <Text size="small" className="min-w-0 flex-1">{t}, {cat?.types.find((x) => x.name === t)?.count} products</Text>
                      <Tools name={t} i={j} n={types.length} onMove={(d) => set(i, { type_order: swap(types, j, d) })} />
                    </li>
                  ))}</ul>
                </div>
                <Field id={`f-${c.handle}`} label="Featured product" hint="Leave it automatic to show the best seller. If your choice sells out, the best seller takes its place.">
                  <ProductPicker key={c.product_id ?? "auto"} id={`f-${c.handle}`} value={c.product_id ? known.get(c.product_id) ?? null : null} onPick={(p) => pick(i, p)} />
                  {c.product_id && <Button type="button" size="small" variant="secondary" className="self-start" onClick={() => set(i, { product_id: null })}>Make automatic</Button>}
                </Field>
              </div>
            )}
          </li>
        )
      })}</ul>
    </div>
  )
}

const DAYS: [keyof Hours, string][] = [["weekdays", "Monday to Friday"], ["saturday", "Saturday"], ["sunday", "Sunday"]]
const Contact = ({ c, set }: { c: Menus["contact"]; set: (x: Partial<Menus["contact"]>) => void }) => {
  const time = (d: keyof Hours, i: 0 | 1, v: string) => { const h = [...c.hours[d]!] as [string, string]; h[i] = v; set({ hours: { ...c.hours, [d]: h } }) }
  return <>
    <div className="grid gap-6 sm:grid-cols-2">
      <Field id="c-wa" label="WhatsApp number"><Input id="c-wa" type="tel" maxLength={25} placeholder="+91 99208 02222" value={c.whatsapp} onChange={(e) => set({ whatsapp: e.target.value })} /></Field>
      <Field id="c-ph" label="Phone number"><Input id="c-ph" type="tel" maxLength={25} value={c.phone} onChange={(e) => set({ phone: e.target.value })} /></Field>
    </div>
    <Field id="c-em" label="Email"><Input id="c-em" type="email" maxLength={200} value={c.email} onChange={(e) => set({ email: e.target.value })} /></Field>
    <Field id="c-ad" label="Address" hint="Up to 4 lines."><Textarea id="c-ad" rows={3} value={c.address.join("\n")} onChange={(e) => set({ address: e.target.value.split("\n") })} /></Field>
    <div className="grid gap-6 sm:grid-cols-2">
      <Field id="c-lm" label="Landmark (optional)" hint="Shown on the Contact page only."><Input id="c-lm" maxLength={80} value={c.landmark} onChange={(e) => set({ landmark: e.target.value })} /></Field>
      <Field id="c-mp" label="Google Maps link (optional)"><Input id="c-mp" placeholder="https://" value={c.map ?? ""} onChange={(e) => set({ map: e.target.value })} /></Field>
    </div>
    <div className="flex flex-col gap-2">
      <Text size="small" weight="plus">Opening hours</Text>
      <ul className="divide-y border border-ui-border-base">{DAYS.map(([d, label]) => { const h = c.hours[d]; return (
        <li key={d} className="flex min-h-14 flex-wrap items-center gap-3 px-3 py-2">
          <Switch aria-label={`Open ${label}`} checked={!!h} onCheckedChange={(on) => set({ hours: { ...c.hours, [d]: on ? ["10:00", "18:00"] : null } })} />
          <Text size="small" className="min-w-32 flex-1">{label}</Text>
          {h ? <div className="flex items-center gap-2"><Input type="time" aria-label={`${label} opens`} value={h[0]} onChange={(e) => time(d, 0, e.target.value)} /><Text size="small">to</Text><Input type="time" aria-label={`${label} closes`} value={h[1]} onChange={(e) => time(d, 1, e.target.value)} /></div> : <Text size="small" className="text-ui-fg-subtle">Closed</Text>}
        </li>
      ) })}</ul>
    </div>
    {(["instagram", "youtube", "facebook"] as const).map((k) => <Field key={k} id={`c-${k}`} label={`${{ instagram: "Instagram", youtube: "YouTube", facebook: "Facebook" }[k]} link`} hint={k === "facebook" ? "Leave a link empty to hide its button." : undefined}><Input id={`c-${k}`} placeholder="https://" maxLength={300} value={c.social[k] ?? ""} onChange={(e) => set({ social: { ...c.social, [k]: e.target.value } })} /></Field>)}
  </>
}

export const MenuForm = ({ menu, data, onClose, onSaved }: { menu: Key; data: MenuData; onClose: () => void; onSaved: () => void }) => {
  const [m, setM] = useState<Menus>(data.menus), set = <K extends Key>(k: K, x: Partial<Menus[K]>) => setM((o) => ({ ...o, [k]: { ...o[k], ...x } }))
  const column = (i: number, x: Partial<Menus["footer"]["columns"][number]>) => set("footer", { columns: m.footer.columns.map((c, j) => (j === i ? { ...c, ...x } : c)) })
  const save = useMutation({ mutationFn: () => request(`/admin/menus/${menu}`, m[menu]), onSuccess: () => { toast.success("Saved"); onSaved() }, onError: (e) => { toast.error(e.message) } })
  return (
    <FocusModal open onOpenChange={(o) => { if (!o) onClose() }}>
      <FocusModal.Content>
        <form className="flex h-full flex-col overflow-hidden" onSubmit={(e) => { e.preventDefault(); if (!save.isPending) save.mutate() }}>
          <FocusModal.Header />
          <FocusModal.Body className="overflow-y-auto">
            <div className="mx-auto flex w-full max-w-[760px] flex-col gap-y-8 px-6 py-10">
              <div><FocusModal.Title asChild><Heading>{MENU[menu].label}</Heading></FocusModal.Title><FocusModal.Description className="text-ui-fg-subtle">{MENU[menu].about}</FocusModal.Description></div>
              <datalist id="site-pages">{[...PAGES, ...data.categories.map((c) => `/categories/${c.handle}`), ...data.collections.map((h) => `/collections/${h}`)].map((p) => <option key={p} value={p} />)}</datalist>
              {menu === "shop" && <div className="grid gap-6 sm:grid-cols-2">
                <Field id="n-name" label="Shop name"><Input id="n-name" maxLength={40} value={m.shop.name} onChange={(e) => set("shop", { name: e.target.value })} /></Field>
                <Field id="n-type" label="What the shop sells" hint="Your products, menus and homepage stay as they are."><Select value={m.shop.type} onValueChange={(type) => set("shop", { type: type as Menus["shop"]["type"] })}><Select.Trigger id="n-type"><Select.Value /></Select.Trigger><Select.Content>{Object.entries(SHOP_TYPES).map(([k, t]) => <Select.Item key={k} value={k}>{t}</Select.Item>)}</Select.Content></Select></Field>
              </div>}
              {menu === "contact" && <Contact c={m.contact} set={(x) => set("contact", x)} />}
              {menu === "offer" && <>
                <div className="flex items-center gap-3"><Switch id="o-on" checked={m.offer.visible} onCheckedChange={(visible) => set("offer", { visible })} /><Label htmlFor="o-on" size="small" weight="plus">Show on the website</Label></div>
                <div className="grid gap-6 sm:grid-cols-2">
                  <Field id="o-code" label="Offer code" hint="It must be active under Promotions. If you end it there, the website stops showing it."><Input id="o-code" maxLength={40} value={m.offer.code} onChange={(e) => set("offer", { code: e.target.value })} /></Field>
                  <Field id="o-text" label="What it gives" hint="Such as 10% off. Shown as: Use code SAVE10 for 10% off."><Input id="o-text" maxLength={40} value={m.offer.text} onChange={(e) => set("offer", { text: e.target.value })} /></Field>
                </div>
              </>}
              {menu === "top" && <>
                <Field id="t-text" label="Message"><Input id="t-text" maxLength={50} value={m.top.text} onChange={(e) => set("top", { text: e.target.value })} /></Field>
                <div className="grid gap-6 sm:grid-cols-2">
                  <Field id="t-offer" label="Offer (optional)"><Input id="t-offer" maxLength={50} value={m.top.offer} onChange={(e) => set("top", { offer: e.target.value })} /></Field>
                  <Field id="t-code" label="Offer code (optional)" hint="Shown in gold inside the offer. It must be active under Promotions."><Input id="t-code" maxLength={40} value={m.top.code ?? ""} onChange={(e) => set("top", { code: e.target.value })} /></Field>
                </div>
                <Links id="t" title="Links" value={m.top.links} max={5} onChange={(links) => set("top", { links })} />
              </>}
              {menu === "main" && <Links id="m" title="Links" hint="Up to 4, so they fit beside your categories." value={m.main.links} max={4} onChange={(links) => set("main", { links })} />}
              {menu === "phone" && <>
                <Links id="p1" title="Above the categories" value={m.phone.first} max={6} onChange={(first) => set("phone", { first })} />
                <Links id="p2" title="Below the categories" value={m.phone.last} max={12} onChange={(last) => set("phone", { last })} />
              </>}
              {menu === "footer" && <>
                {m.footer.columns.map((c, i) => (
                  <div key={i} className="flex flex-col gap-3">
                    <Field id={`f${i}`} label={`Column ${i + 1} heading`}><Input id={`f${i}`} maxLength={30} value={c.title} onChange={(e) => column(i, { title: e.target.value })} /></Field>
                    <Links id={`f${i}`} title={`Links in ${c.title || `column ${i + 1}`}`} value={c.links} max={12} onChange={(links) => column(i, { links })} />
                  </div>
                ))}
                <Links id="fl" title="Small links at the bottom" value={m.footer.legal} max={5} onChange={(legal) => set("footer", { legal })} />
              </>}
              {menu === "categories" && <Categories data={data} items={m.categories.items} onChange={(items) => set("categories", { items })} />}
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
