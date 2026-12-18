import { Photo, Plus, Sparkles, XMarkMini } from "@medusajs/icons"
import { Button, Heading, IconButton, Input, Switch, Text, Textarea, toast, usePrompt } from "@medusajs/ui"
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query"
import { useEffect, useRef, useState } from "react"
import { Link, useBlocker, useNavigate } from "react-router-dom"
import { Field, Part } from "../../lib/fields"
import { CategorySelect, useCategories } from "../../lib/offers"
import { rupees } from "../../lib/quotes"
import { request, smallPhoto, uploadPhoto } from "../../lib/request"

type Choice = { name: string; price: string; mrp: string; stock: string }
type Written = { title: string; description: string; highlights: string[]; in_the_box: string[]; category_id: string; check: string[] }
const blank = (): Choice => ({ name: "", price: "", mrp: "", stock: "" })
const START = { title: "", description: "", category_id: "", photos: [] as string[], several: false, option: "Color", choices: [blank()], highlights: "", box: "", warranty: "", hsn: "", sku: "" }
const lines = (s: string) => s.split("\n").map((x) => x.replace(/^[\s\-*•]+/, "").trim()).filter(Boolean)

const AddProductPage = () => {
  const [f, setF] = useState(START), [tried, setTried] = useState(false), [busy, setBusy] = useState(0), [over, setOver] = useState(false), saved = useRef(false), go = useNavigate(), client = useQueryClient(), ask = usePrompt()
  const set = (x: Partial<typeof START>) => setF((o) => ({ ...o, ...x })), rows = f.several ? f.choices : f.choices.slice(0, 1), setRow = (i: number, x: Partial<Choice>) => set({ choices: f.choices.map((c, j) => (j === i ? { ...c, ...x } : c)) })
  const all = useCategories(), originals = useRef(new Map<string, File>()), [note, setNote] = useState(""), [check, setCheck] = useState<string[] | null>(null), { data: ai } = useQuery({ queryKey: ["write-product"], queryFn: () => request<{ ready: boolean }>("/admin/write-product") })
  const dirty = JSON.stringify(f) !== JSON.stringify(START), block = useBlocker(() => dirty && !saved.current)
  useEffect(() => { const stay = (e: BeforeUnloadEvent) => { if (dirty && !saved.current) e.preventDefault() }; window.addEventListener("beforeunload", stay); return () => window.removeEventListener("beforeunload", stay) }, [dirty])
  useEffect(() => { if (block.state === "blocked") ask({ title: "Leave without saving?", description: "What you typed here will be lost.", confirmText: "Leave", cancelText: "Keep editing" }).then((yes) => (yes ? block.proceed() : block.reset())) }, [block.state])
  const addPhotos = async (list: FileList | null) => {
    const room = 12 - f.photos.length, files = [...(list ?? [])]
    if (files.length > room) toast.error("A product can have 12 photos.")
    for (const x of files.slice(0, room)) { setBusy((n) => n + 1); try { const url = await uploadPhoto(x); originals.current.set(url, x); setF((o) => ({ ...o, photos: [...o.photos, url] })) } catch (e) { toast.error((e as Error).message) } finally { setBusy((n) => n - 1) } }
  }
  const write = useMutation({
    mutationFn: async () => {
      const list = f.photos.slice(0, 5).map((p) => originals.current.get(p)).filter((x): x is File => !!x)
      return request<Written>("/admin/write-product", { photos: await Promise.all(list.map(smallPhoto)), name: f.title, note })
    },
    // A name or category the shop chose stays. What is written can be changed like any other text.
    onSuccess: (w) => { setF((o) => ({ ...o, title: o.title.trim() ? o.title : w.title, description: w.description, category_id: o.category_id || w.category_id, highlights: w.highlights.join("\n"), box: w.in_the_box.join("\n") })); setCheck(w.check); toast.success("Written. Read it through before you publish.") }, onError: (e) => toast.error(e.message),
  })
  const startWriting = async () => { if ([f.description, f.highlights, f.box].some((x) => x.trim()) && !(await ask({ title: "Write these again?", description: "The description, highlights and box contents you have now will be replaced.", confirmText: "Write again", cancelText: "Keep mine" }))) return; write.mutate() }
  const num = (s: string) => (s.trim() ? Number(s) : null), wrong = (c: Choice) => ({ name: f.several && !c.name.trim() ? "Add a name." : "", price: !(Number(c.price) > 0) ? "Add a price." : "", mrp: c.mrp && Number(c.mrp) < Number(c.price) ? "Lower than the price." : "" })
  const bad = !f.title.trim() || rows.some((c) => Object.values(wrong(c)).some(Boolean))
  const save = useMutation({
    mutationFn: (publish: boolean) => request<{ id: string; warning: string }>("/admin/shop-products", { publish, title: f.title, description: f.description, category_id: f.category_id, photos: f.photos, option: f.several ? f.option.trim() || "Option" : "", highlights: lines(f.highlights), in_the_box: lines(f.box), warranty: f.warranty, hsn: f.hsn, sku: f.several ? "" : f.sku, variants: rows.map((c) => ({ name: c.name, price: Number(c.price), mrp: num(c.mrp), stock: num(c.stock) })) }),
    onSuccess: (r, publish) => { saved.current = true; for (const k of ["products", "stock", "overview"]) client.invalidateQueries({ queryKey: [k] }); if (r.warning) toast.warning(r.warning); else toast.success(publish ? "Published. It is on your website within a minute." : "Saved. It stays hidden until you publish it."); go(`/products/${r.id}`) },
    onError: (e) => toast.error(e.message),
  })
  const submit = (publish: boolean) => { setTried(true); if (bad) { toast.error("Fill in the marked boxes first."); setTimeout(() => document.querySelector<HTMLElement>(".etz-add [aria-invalid=true]")?.focus()); return } save.mutate(publish) }
  const prices = rows.map((c) => Number(c.price)).filter((n) => n > 0), low = Math.min(...prices), first = rows.find((c) => Number(c.price) === low), cut = first && Number(first.mrp) > low ? Number(first.mrp) : 0, cat = all.find((c) => c.id === f.category_id)
  const buttons = <><Button variant="secondary" disabled={save.isPending || busy > 0 || write.isPending} onClick={() => submit(false)}>Save as hidden</Button><Button isLoading={save.isPending} disabled={busy > 0 || write.isPending} onClick={() => submit(true)}>Publish</Button></>
  const money = (i: number, k: "price" | "mrp" | "stock", label: string, hint: string) => {
    const c = rows[i], why = tried && k !== "stock" ? wrong(c)[k] : "", id = `${k}-${i}`
    return <label className="etz-cell" htmlFor={id}><span>{label}</span><span className="etz-money" data-bad={!!why || undefined}>{k !== "stock" && "₹"}<input id={id} inputMode={k === "stock" ? "numeric" : "decimal"} autoComplete="off" maxLength={10} placeholder={hint} aria-invalid={!!why} aria-label={f.several ? `${label} of ${c.name || `option ${i + 1}`}` : label} value={c[k]} onChange={(e) => setRow(i, { [k]: e.target.value.replace(k === "stock" ? /\D/g : /[^\d.]/g, "") })} /></span>{why && <small>{why}</small>}</label>
  }
  return (
    <div className="etz-add flex flex-col gap-4">
      <div className="flex flex-wrap items-end justify-between gap-3 px-1 pt-3"><div><Heading className="!text-[26px] !leading-8">Add product</Heading><Text className="text-ui-fg-subtle">Only the name and price are needed. You can change everything later.</Text></div><div className="flex gap-2">{buttons}</div></div>
      <div className="grid grid-cols-1 items-start gap-4 xl:grid-cols-[minmax(0,1fr)_320px]">
        <div className="flex min-w-0 flex-col gap-4">
          <Part title="Photos" text="The first photo is the main one. White backgrounds look best.">
            <div className="etz-photos">
              {f.photos.map((p, i) => <figure key={p}><img src={p} alt={`Photo ${i + 1}`} /><IconButton type="button" size="small" aria-label={`Remove photo ${i + 1}`} onClick={() => set({ photos: f.photos.filter((x) => x !== p) })}><XMarkMini /></IconButton>{i ? <button type="button" onClick={() => set({ photos: [p, ...f.photos.filter((x) => x !== p)] })}>Make main</button> : <figcaption>Main photo</figcaption>}</figure>)}
              {f.photos.length < 12 && <label className="etz-drop" data-over={over || undefined} onDragOver={(e) => { e.preventDefault(); setOver(true) }} onDragLeave={() => setOver(false)} onDrop={(e) => { e.preventDefault(); setOver(false); void addPhotos(e.dataTransfer.files) }}><Photo /><span>{busy ? "Uploading…" : "Add photos"}</span><small>JPG, PNG or WebP, up to 5 MB</small><input type="file" multiple accept="image/jpeg,image/png,image/webp" className="sr-only" disabled={busy > 0} onChange={(e) => { void addPhotos(e.target.files).then(() => undefined); e.target.value = "" }} /></label>}
            </div>
            {ai && <div className="etz-ai">
              <Sparkles /><div className="min-w-0 flex-1"><Text weight="plus">Write the details from these photos</Text><Text size="small" className="text-ui-fg-subtle">{!ai.ready ? "AI can write the name, description and highlights for you. It needs a Claude key first." : "AI writes the name, description, highlights and category. You check them before publishing."}</Text>
                {ai.ready && <Input id="p-note" size="small" maxLength={500} className="mt-3" aria-label="Anything the photos do not show" placeholder="Anything the photos do not show, such as 2 metre cable (optional)" value={note} onChange={(e) => setNote(e.target.value)} />}</div>
              {ai.ready ? <Button type="button" variant="secondary" isLoading={write.isPending} disabled={!f.photos.length || busy > 0} onClick={startWriting}>{write.isPending ? "Writing" : f.photos.length ? "Write details" : "Add a photo first"}</Button> : <Button variant="secondary" asChild><Link to="/integrations">Connect Claude</Link></Button>}
            </div>}
            {check && <div className="etz-check" role="status"><Text weight="plus">Check before you publish</Text>{check.length ? <ul>{check.map((x) => <li key={x}>{x}</li>)}</ul> : <Text size="small">Read the text once. AI can make mistakes.</Text>}</div>}
          </Part>
          <Part title="Name and description">
            <Field id="p-title" label="Product name" hint={tried && !f.title.trim() ? "Add a name." : undefined}><Input id="p-title" maxLength={150} placeholder="HDMI Switch 4K, 3 In 1 Out" aria-invalid={tried && !f.title.trim()} value={f.title} onChange={(e) => set({ title: e.target.value })} /></Field>
            <Field id="p-text" label="Description"><Textarea id="p-text" rows={5} maxLength={5000} placeholder="What it does, what it works with and who it is for" value={f.description} onChange={(e) => set({ description: e.target.value })} /></Field>
            <Field id="p-cat" label="Category" hint={f.category_id ? undefined : "Without one, customers find it only by searching."}><CategorySelect id="p-cat" value={f.category_id} onChange={(category_id) => set({ category_id })} /></Field>
          </Part>
          <Part title="Price and stock" text="Prices include GST. Leave stock empty to sell without counting.">
            <div className="flex items-center gap-3"><Switch id="p-several" checked={f.several} onCheckedChange={(several) => set({ several, choices: several && f.choices.length < 2 ? [...f.choices, blank()] : f.choices })} /><label htmlFor="p-several" className="txt-small-plus">This product comes in options, like colours or lengths</label></div>
            {f.several && <Field id="p-option" label="What differs?"><Input id="p-option" list="p-kinds" maxLength={30} className="max-w-60" value={f.option} onChange={(e) => set({ option: e.target.value })} /></Field>}
            <datalist id="p-kinds">{["Color", "Size", "Length", "Style", "Material"].map((x) => <option key={x} value={x} />)}</datalist>
            <div className="flex flex-col gap-4">{rows.map((c, i) => <div key={i} className="etz-choice" data-several={f.several || undefined}>
              {f.several && <label className="etz-cell" htmlFor={`name-${i}`}><span>{f.option.trim() || "Option"}</span><span className="etz-money" data-bad={(tried && !!wrong(c).name) || undefined}><input id={`name-${i}`} maxLength={80} placeholder={["Black", "White", "Blue"][i] ?? ""} aria-invalid={tried && !!wrong(c).name} value={c.name} onChange={(e) => setRow(i, { name: e.target.value })} /></span>{tried && wrong(c).name && <small>{wrong(c).name}</small>}</label>}
              {money(i, "price", "Price", "999")}{money(i, "mrp", "MRP", "1999")}{money(i, "stock", "Stock", "Any")}
              {f.several && <IconButton type="button" variant="transparent" className="mt-6" aria-label={`Remove ${c.name || `option ${i + 1}`}`} disabled={rows.length === 1} onClick={() => set({ choices: f.choices.filter((_, j) => j !== i) })}><XMarkMini /></IconButton>}
            </div>)}</div>
            {f.several && <div className="flex flex-wrap items-center justify-between gap-3"><Button type="button" size="small" variant="secondary" disabled={rows.length >= 50} onClick={() => set({ choices: [...f.choices, { ...blank(), price: f.choices.at(-1)?.price ?? "", mrp: f.choices.at(-1)?.mrp ?? "" }] })}><Plus />Add option</Button><Text size="small" className="text-ui-fg-subtle">Both a colour and a size? <Link className="text-ui-fg-interactive" to="/products/create">Use the full form</Link></Text></div>}
          </Part>
          <Part title="More details" text="All optional.">
            <Field id="p-points" label="Highlights" hint="One on each line."><Textarea id="p-points" rows={4} placeholder={"4K at 60 Hz\nNo driver needed"} value={f.highlights} onChange={(e) => set({ highlights: e.target.value })} /></Field>
            <Field id="p-box" label="In the box" hint="One on each line."><Textarea id="p-box" rows={3} placeholder={"1 HDMI switch\n1 remote"} value={f.box} onChange={(e) => set({ box: e.target.value })} /></Field>
            <div className="grid gap-5 md:grid-cols-3"><Field id="p-war" label="Warranty"><Input id="p-war" maxLength={100} placeholder="6 months" value={f.warranty} onChange={(e) => set({ warranty: e.target.value })} /></Field><Field id="p-hsn" label="HSN code"><Input id="p-hsn" inputMode="numeric" maxLength={8} value={f.hsn} onChange={(e) => set({ hsn: e.target.value.replace(/\D/g, "") })} /></Field>{!f.several && <Field id="p-sku" label="SKU"><Input id="p-sku" maxLength={60} value={f.sku} onChange={(e) => set({ sku: e.target.value })} /></Field>}</div>
          </Part>
        </div>
        <section aria-label="Preview" className="etz-preview"><Text size="small" weight="plus" className="pb-2">On your website</Text>
          <div className="etz-card">{f.photos[0] ? <img src={f.photos[0]} alt="" /> : <span><Photo />No photo yet</span>}<Text size="small" className="text-ui-fg-subtle">{cat?.name ?? "Category"}</Text><Text weight="plus" className="line-clamp-2">{f.title.trim() || "Product name"}</Text><p>{prices.length ? <><b>{new Set(prices).size > 1 && "From "}{rupees(low)}</b>{cut > 0 && <><s>{rupees(cut)}</s><em>Save {rupees(cut - low)}</em></>}</> : <b>₹0</b>}</p></div>
        </section>
      </div>
      <div className="flex justify-end gap-2 pb-4">{buttons}</div>
    </div>
  )
}

export default AddProductPage
