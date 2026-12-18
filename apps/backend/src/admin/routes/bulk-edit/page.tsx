import { ArrowDownTray, ArrowUpTray, Tag, XMarkMini } from "@medusajs/icons"
import { Button, Checkbox, Container, Heading, IconButton, Input, Text, toast, usePrompt } from "@medusajs/ui"
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query"
import { memo, useCallback, useEffect, useMemo, useRef, useState } from "react"
import { Link } from "react-router-dom"
import { type BP, type BV, change, dirty, type Draft, fromCsv, KEYS, merge, num, type PD, problem, reverse, type Round, text, toCsv, touched, touchedP, value, type Way, type VD, work } from "../../lib/bulk"
import { Empty, Wait } from "../../lib/empty"
import { Field, type PickedProduct, ProductPicker, Thumb } from "../../lib/fields"
import { many, Shot } from "../../lib/groups"
import { CategorySelect, Pick, useCategories } from "../../lib/offers"
import { request } from "../../lib/request"

const PAGE = 50, NONE: Draft = { v: {}, p: {} }
/** Kept while you visit other pages of the admin, so a click on the menu does not lose your changes. */
let kept = NONE
type Row = { p: BP; v: BV; first: boolean }
type Tab = "all" | "changed" | "problems" | "sold_out" | "hidden"
type Names = { cat: (id: string | null) => string; title: (id: string) => string }
const NAME = { price: "Price", mrp: "MRP", stock: "Stock" }

const Line = memo(({ r: { p, v, first }, d, on, names, pick, type }: { r: Row; d: Draft; on: boolean; names: Names; pick: (id: string) => void; type: (id: string, x: VD) => void }) => {
  const name = v.option ? `${p.title}, ${v.option}` : p.title, bad = problem(d, v), x = d.p[p.id] ?? {}
  const notes = !first ? [] : [touchedP(d, p, "category") && `Moves to ${names.cat(x.category!)}`, touchedP(d, p, "shown") && (x.shown ? "Will show on the website" : "Will be hidden"), touchedP(d, p, "together") && (x.together!.length ? `Bought together: ${x.together!.map(names.title).join("; ")}` : "Bought together will be empty")].filter(Boolean)
  return (
    <div className="etz-bulk" data-first={first || undefined}>
      <Checkbox aria-label={`Select ${name}`} checked={on} onCheckedChange={() => pick(v.id)} />
      {first ? <Shot src={p.thumbnail} /> : <span className="etz-shot !border-0" />}
      <div className="min-w-0">{first && <Link to={`/products/${p.id}`} className="etz-name line-clamp-2">{p.title}</Link>}{first && <Text size="small" className="text-ui-fg-subtle">{names.cat(p.category)}{!p.shown && ". Hidden on the website"}</Text>}{v.option && <Text size="small">{v.option}</Text>}{notes.map((n, i) => <Text key={i} size="small" className="etz-new">{n}</Text>)}{bad && <Text size="small" className="text-ui-fg-error">{bad}</Text>}</div>
      {KEYS.map((k) => { const t = touched(d, v, k); return <label key={k} data-changed={t || undefined}><span>{NAME[k]}</span><span className="etz-money">{k !== "stock" && "₹"}<input inputMode={k === "stock" ? "numeric" : "decimal"} autoComplete="off" aria-label={`${NAME[k]} of ${name}`} placeholder={k === "stock" ? "Always" : k === "mrp" ? "None" : ""} value={value(d, v, k)} onChange={(e) => type(v.id, { [k]: e.target.value.replace(k === "stock" ? /\D/g : /[^\d.]/g, "") })} /></span><small>{t ? `Was ${v[k] === null ? (k === "stock" ? "always" : "empty") : `${k === "stock" ? "" : "₹"}${v[k]!.toLocaleString("en-IN")}`}` : ""}</small></label> })}
    </div>
  )
}, (a, b) => a.r.p === b.r.p && a.r.v === b.r.v && a.r.first === b.r.first && a.on === b.on && a.names === b.names && a.d.v[a.r.v.id] === b.d.v[b.r.v.id] && a.d.p[a.r.p.id] === b.d.p[b.r.p.id])

type Job = "price" | "mrp" | "stock" | "category" | "shown" | "together"
/** One change for everything that is selected. It fills in the table and saves nothing. */
const Change = ({ rows, d, max, apply }: { rows: Row[]; d: Draft; max: number; apply: (x: Draft, said: string) => void }) => {
  const [job, setJob] = useState<Job>("price"), [way, setWay] = useState<Way>("up"), [by, setBy] = useState(""), [round, setRound] = useState<Round>("whole"), [cat, setCat] = useState(""), [friend, setFriend] = useState<PickedProduct | null>(null)
  const products = [...new Map(rows.map((r) => [r.p.id, r.p])).values()], n = num(by), money = job === "price" || job === "mrp", ok = money || job === "stock" ? n !== null && !Number.isNaN(n) && (job === "stock" || n > 0) && !(money && way === "down" && n >= 100) : job === "category" ? !!cat : job === "together" ? !!friend : true
  const each = (f: (r: Row) => VD | null, what: string) => { const out: Draft = { v: {}, p: {} }; let skipped = 0; for (const r of rows) { const x = f(r); if (x) out.v[r.v.id] = x; else skipped++ } apply(out, `${what} filled in for ${many(rows.length - skipped, "option")}.${skipped ? ` ${skipped} had no ${what === "MRP" ? "MRP" : "price"} to start from.` : ""}`) }
  const all = (f: (p: BP) => PD | null, what: string, why = "") => { const out: Draft = { v: {}, p: {} }; let skipped = 0; for (const p of products) { const x = f(p); if (x) out.p[p.id] = x; else skipped++ } apply(out, `${what} for ${many(products.length - skipped, "product")}.${skipped ? ` ${skipped} ${why}` : ""}`) }
  const run = () => {
    if (money) each((r) => {
      const now = num(value(d, r.v, job)); if (way !== "set" && !now) return null
      const to = work(now ?? 0, way, n!, round), mrp = num(value(d, r.v, "mrp"))
      // Where the MRP is the same as the price, it goes up with it. An MRP below the price is not allowed.
      return { [job]: text(to), ...(job === "price" && mrp !== null && mrp === now && to > mrp ? { mrp: text(to) } : {}) }
    }, NAME[job as "price"])
    else if (job === "stock") each(() => ({ stock: String(n) }), "Stock")
    else if (job === "category") all(() => ({ category: cat }), "Category changed")
    else if (job === "together") all((p) => { const l = d.p[p.id]?.together ?? p.together; return p.id === friend!.id || l.includes(friend!.id) || l.length >= max ? null : { together: [...l, friend!.id] } }, "Bought together filled in", "skipped: already there, full, or the same product.")
  }
  return (
    <form className="etz-adding flex flex-col gap-4 px-6 py-4" onSubmit={(e) => { e.preventDefault(); if (ok) run() }}>
      <div className="flex flex-wrap items-center gap-x-4 gap-y-2"><Text size="small" weight="plus">Change {many(rows.length, "option")} of {many(products.length, "product")}</Text>
        <Pick<Job> label="What to change" value={job} options={[["price", "Price"], ["mrp", "MRP"], ["stock", "Stock"], ["category", "Category"], ["shown", "Show or hide"], ["together", "Bought together"]]} onChange={(j) => { setJob(j); setBy(""); setWay(j === "mrp" ? "set" : "up") }} /></div>
      <div className="flex flex-wrap items-end gap-3">
        {money && <><select className="etz-select !w-52" aria-label="How to change it" value={way} onChange={(e) => setWay(e.target.value as Way)}><option value="up">Increase by %</option><option value="down">Decrease by %</option><option value="more">Increase by ₹</option><option value="less">Decrease by ₹</option><option value="set">Set to ₹</option></select>
          <Input className="w-28" inputMode="decimal" aria-label={way === "up" || way === "down" ? "Percent" : "Rupees"} placeholder={way === "up" || way === "down" ? "%" : "₹"} value={by} onChange={(e) => setBy(e.target.value.replace(/[^\d.]/g, ""))} />
          {way !== "set" && <select className="etz-select !w-52" aria-label="Round the result" value={round} onChange={(e) => setRound(e.target.value as Round)}><option value="whole">Round to ₹1</option><option value="nine">Make it end in 9</option></select>}</>}
        {job === "stock" && <Input className="w-40" inputMode="numeric" aria-label="Stock of each option" placeholder="Stock of each" value={by} onChange={(e) => setBy(e.target.value.replace(/\D/g, ""))} />}
        {job === "category" && <div className="w-72 max-sm:w-full"><CategorySelect id="b-cat" value={cat} onChange={setCat} /></div>}
        {job === "together" && <div className="min-w-0 flex-1 basis-72">{friend ? <div className="flex items-center gap-3"><Thumb src={friend.thumbnail} /><Text size="small" className="min-w-0 flex-1">{friend.title}</Text><IconButton type="button" size="small" variant="transparent" aria-label="Choose another product" onClick={() => setFriend(null)}><XMarkMini /></IconButton></div> : <Field id="b-friend" label="Offer this product with the selected ones"><ProductPicker id="b-friend" value={null} onPick={setFriend} /></Field>}</div>}
        {job === "shown" ? <><Button type="button" size="small" onClick={() => all(() => ({ shown: true }), "Show on the website filled in")}>Show on website</Button><Button type="button" size="small" variant="secondary" onClick={() => all(() => ({ shown: false }), "Hide filled in")}>Hide</Button></> : <Button type="submit" size="small" disabled={!ok}>Fill in</Button>}
        {job === "mrp" && <Button type="button" size="small" variant="secondary" onClick={() => each(() => ({ mrp: "" }), "Empty MRP")}>Remove MRP</Button>}
        {job === "stock" && <Button type="button" size="small" variant="secondary" onClick={() => each(() => ({ stock: "" }), "Always in stock")}>Always in stock</Button>}
        {job === "together" && <Button type="button" size="small" variant="secondary" onClick={() => all(() => ({ together: [] }), "Bought together emptied")}>Remove all</Button>}
      </div>
      {job === "price" && <Text size="small" className="text-ui-fg-subtle">Where the MRP is the same as the price, it goes up with it. Otherwise the MRP stays.</Text>}
    </form>
  )
}

const BulkEdit = () => {
  const client = useQueryClient(), ask = usePrompt(), { data, error, refetch } = useQuery({ queryKey: ["bulk-products"], queryFn: () => request<{ max_together: number; products: BP[] }>("/admin/bulk-products"), refetchOnWindowFocus: false, staleTime: 0 }), cats = useCategories()
  const [d, setD] = useState(kept), [on, setOn] = useState<Set<string>>(new Set()), [tab, setTab] = useState<Tab>("all"), [q, setQ] = useState(""), [cat, setCat] = useState(""), [from, setFrom] = useState(0), [errors, setErrors] = useState<string[]>([]), [back, setBack] = useState<{ draft: Draft; n: number } | null>(null), [sent, setSent] = useState(0), file = useRef<HTMLInputElement>(null)
  useEffect(() => { kept = d }, [d])
  const products = data?.products ?? []
  const names = useMemo<Names>(() => { const c = new Map(cats.map((x) => [x.id, x])), t = new Map((data?.products ?? []).map((p) => [p.id, p.title])); return { title: (id) => t.get(id) ?? "Deleted product", cat: (id) => { const x = id ? c.get(id) : null, m = x?.parent_category_id ? c.get(x.parent_category_id) : null; return x ? (m ? `${m.name} > ${x.name}` : x.name) : "No category" } } }, [cats, data])
  const changed = useMemo(() => products.filter((p) => dirty(d, p)), [data, d]), broken = useMemo(() => changed.flatMap((p) => p.variants.filter((v) => problem(d, v))), [changed, d]), options = changed.reduce((s, p) => s + Math.max(1, p.variants.filter((v) => KEYS.some((k) => touched(d, v, k))).length), 0)
  useEffect(() => { if (!changed.length) return; const stop = (e: BeforeUnloadEvent) => e.preventDefault(); addEventListener("beforeunload", stop); return () => removeEventListener("beforeunload", stop) }, [changed.length > 0])
  const shown = useMemo(() => {
    const w = q.toLowerCase().split(/\s+/).filter(Boolean), under = new Set([cat, ...cats.filter((c) => c.parent_category_id === cat).map((c) => c.id)]), edited = new Set(changed), bad = new Set(broken)
    return products.filter((p) => (!cat || (p.category && under.has(p.category))) && (tab !== "changed" || edited.has(p)) && (tab !== "hidden" || !p.shown)).flatMap((p) => p.variants.filter((v) => { const t = `${p.title} ${v.option} ${v.sku}`.toLowerCase(); return w.every((x) => t.includes(x)) && (tab !== "sold_out" || v.stock === 0) && (tab !== "problems" || bad.has(v)) }).map((v, i): Row => ({ p, v, first: !i })))
  }, [data, cats, q, cat, tab, tab === "changed" ? changed : 0, tab === "problems" ? broken : 0])
  const start = from < shown.length ? from : 0, page = shown.slice(start, start + PAGE).map((r, i) => (i || r.first ? r : { ...r, first: true })), chosen = useMemo(() => products.flatMap((p) => p.variants.filter((v) => on.has(v.id)).map((v): Row => ({ p, v, first: false }))), [data, on]), every = shown.length > 0 && shown.every((r) => on.has(r.v.id))
  const look = (f: () => void) => { f(); setFrom(0) }
  const pick = useCallback((id: string) => setOn((s) => { const n = new Set(s); if (!n.delete(id)) n.add(id); return n }), []), type = useCallback((id: string, x: VD) => setD((o) => merge(o, { v: { [id]: x }, p: {} })), [])
  const save = useMutation({
    mutationFn: async () => {
      let undo = NONE, done = 0
      try {
        for (let i = 0; i < changed.length; i += 20) { const part = changed.slice(i, i + 20); await request("/admin/bulk-products", { products: part.map((p) => change(d, p)) }); for (const p of part) undo = merge(undo, reverse(d, p)); done += part.length; setSent(done) }
      } finally {
        // What was saved is no longer a change, even when a later part failed.
        if (done) { const saved = changed.slice(0, done); setBack({ draft: undo, n: done }); await refetch(); setD((o) => { const n = { v: { ...o.v }, p: { ...o.p } }; for (const p of saved) { delete n.p[p.id]; for (const v of p.variants) delete n.v[v.id] } return n }); for (const k of ["products", "stock", "shop-categories", "group-products", "overview"]) client.invalidateQueries({ queryKey: [k] }) }
        setSent(0)
      }
      return done
    },
    onSuccess: (n) => { setOn(new Set()); setErrors([]); look(() => setTab("all")); toast.success(`Saved ${many(n, "product")}. The website updates within a minute.`) }, onError: (e) => { refetch(); toast.error(e.message, { duration: 8000 }) },
  })
  const submit = async () => { if (await ask({ title: `Save ${many(changed.length, "product")}?`, description: "The new values go on your website within a minute.", confirmText: "Save", cancelText: "Go back", variant: "confirmation" })) save.mutate() }
  const download = () => { const l = (on.size ? chosen : shown), a = document.createElement("a"); a.href = URL.createObjectURL(new Blob([toCsv(l, (id) => (id ? names.cat(id) : ""))], { type: "text/csv" })); a.download = "etzin-products.csv"; a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 1000) }
  const upload = async (f: File) => {
    if (f.size > 5 * 1024 * 1024) return void toast.error("This file is over 5 MB.")
    if (/\.xlsx?$/i.test(f.name)) return void toast.error("In Excel, choose Save As and pick CSV, then upload that file.")
    const x = fromCsv(await f.text(), products, new Map(cats.map((c) => [names.cat(c.id).toLowerCase(), c.id]))), next = merge(d, x.draft), n = products.filter((p) => dirty(x.draft, p)).length
    setErrors(x.errors); setD(next); look(() => { setQ(""); setCat(""); setTab(n ? "changed" : "all") })
    if (n) toast.success(`The file changes ${many(n, "product")}. Check them, then save.`); else if (!x.errors.length) toast.info("Nothing in this file is different.")
  }
  const tabs: [Tab, string, number][] = [["all", "All", 0], ["changed", "Changed", changed.length], ["problems", "To fix", broken.length], ["sold_out", "Sold out", 0], ["hidden", "Hidden", 0]]
  return (
    <div className="flex flex-col gap-3">
      <Container className="divide-y p-0">
        <div className="flex flex-wrap items-center justify-between gap-3 px-6 py-4">
          <div className="min-w-0"><Heading>Bulk edit</Heading><Text size="small" className="text-ui-fg-subtle">Type in the table, change many at once, or use Excel. Nothing is saved until you press Save.</Text></div>
          <div className="flex flex-wrap gap-2"><Button size="small" variant="transparent" asChild><Link to="/products">All products</Link></Button><Button size="small" variant="secondary" disabled={!shown.length} onClick={download}><ArrowDownTray />Download {on.size ? `${on.size} selected` : "for Excel"}</Button><Button size="small" variant="secondary" disabled={!data || !cats.length} onClick={() => file.current?.click()}><ArrowUpTray />Upload file</Button><input ref={file} type="file" accept=".csv,.xls,.xlsx,text/csv" hidden aria-label="Upload a CSV file" onChange={(e) => { const f = e.target.files?.[0]; if (f) upload(f); e.target.value = "" }} /></div>
        </div>
        {back && !changed.length && <div className="etz-check flex flex-wrap items-center justify-between gap-3 !px-6 py-3"><Text size="small">You saved {many(back.n, "product")}.</Text><div className="flex gap-2"><Button size="small" variant="secondary" onClick={() => { setD(back.draft); setBack(null); look(() => setTab("changed")) }}>Put the old values back</Button><IconButton size="small" variant="transparent" aria-label="Close" onClick={() => setBack(null)}><XMarkMini /></IconButton></div></div>}
        {errors.length > 0 && <div className="etz-check flex items-start justify-between gap-3 !px-6 py-3" role="alert"><div className="min-w-0"><Text size="small" weight="plus">{errors.length === 1 ? "One thing in the file was skipped" : `${errors.length} things in the file were skipped`}</Text><ul className="max-h-40 overflow-auto">{errors.map((e, i) => <li key={i}><Text size="small">{e}</Text></li>)}</ul></div><IconButton size="small" variant="transparent" aria-label="Close" onClick={() => setErrors([])}><XMarkMini /></IconButton></div>}
        <div className="flex flex-wrap gap-3 px-6 py-3"><Input type="search" size="small" aria-label="Search products" placeholder="Product, option or SKU" className="w-64 max-sm:w-full" value={q} onChange={(e) => look(() => setQ(e.target.value))} />
          <select className="etz-select !h-8 !w-64 !py-0 text-sm" aria-label="Category" value={cat} onChange={(e) => look(() => setCat(e.target.value))}><option value="">All categories</option>{cats.filter((c) => !c.parent_category_id).map((m) => <optgroup key={m.id} label={m.name}><option value={m.id}>All of {m.name}</option>{cats.filter((c) => c.parent_category_id === m.id).map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}</optgroup>)}</select></div>
        <div className="etz-tabs" role="group" aria-label="Which products">{tabs.map(([k, l, n]) => <button key={k} type="button" aria-pressed={tab === k} onClick={() => look(() => setTab(k))}>{l}{n > 0 && <b>{n}</b>}</button>)}</div>
        {data && shown.length > 0 && <div className="flex flex-wrap items-center gap-3 px-6 py-3"><label className="flex items-center gap-3 text-sm"><Checkbox checked={every ? true : on.size ? "indeterminate" : false} onCheckedChange={() => setOn((s) => { const n = new Set(s); for (const r of shown) if (every) n.delete(r.v.id); else n.add(r.v.id); return n })} />{every ? "Unselect" : "Select"} all {shown.length} in this list</label>{on.size > 0 && <Button size="small" variant="transparent" onClick={() => setOn(new Set())}>Clear {on.size} selected</Button>}</div>}
        {chosen.length > 0 && <Change rows={chosen} d={d} max={data!.max_together} apply={(x, said) => { setD((o) => merge(o, x)); toast.success(`${said} Not saved yet.`) }} />}
        {error ? <Text className="px-6 py-8">{error.message}</Text> : !data ? <Wait /> : !page.length ? <Empty icon={Tag} title="Nothing in this list" text={tab === "changed" ? "Products you change appear here before you save." : "Try another word, category or tab."} /> : <div><div className="etz-bulk etz-cols" aria-hidden="true"><span /><span /><span>Product</span><span>Price</span><span>MRP</span><span>Stock</span></div>{page.map((r) => <Line key={r.v.id} r={r} d={d} on={on.has(r.v.id)} names={names} pick={pick} type={type} />)}</div>}
        {shown.length > PAGE && <div className="flex items-center justify-between px-6 py-4"><Text size="small" className="text-ui-fg-subtle">{start + 1} to {Math.min(start + PAGE, shown.length)} of {shown.length} options</Text><div className="flex gap-2"><Button size="small" variant="secondary" disabled={!start} onClick={() => setFrom(Math.max(0, start - PAGE))}>Previous</Button><Button size="small" variant="secondary" disabled={start + PAGE >= shown.length} onClick={() => setFrom(start + PAGE)}>Next</Button></div></div>}
      </Container>
      {changed.length > 0 && <div className="etz-save !z-10 border-x"><Text size="small" weight="plus">{save.isPending && sent ? `Saved ${sent} of ${changed.length}…` : `${many(changed.length, "product")} changed${options > changed.length ? ` (${options} options)` : ""}, not saved yet`}</Text>{broken.length > 0 ? <Button size="small" variant="secondary" onClick={() => look(() => setTab("problems"))}>Fix {many(broken.length, "problem")}</Button> : tab !== "changed" && <Button size="small" variant="secondary" onClick={() => look(() => setTab("changed"))}>Check changes</Button>}<Button size="small" variant="secondary" disabled={save.isPending} onClick={() => { setD(NONE); setErrors([]); look(() => setTab("all")) }}>Undo all</Button><Button size="small" disabled={broken.length > 0} isLoading={save.isPending} onClick={submit}>Save</Button></div>}
    </div>
  )
}
export const handle = { breadcrumb: () => "Bulk edit" }
export default BulkEdit
