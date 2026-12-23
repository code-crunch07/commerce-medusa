import { defineRouteConfig } from "@medusajs/admin-sdk"
import { Adjustments, ArrowDownMini, ArrowUpMini } from "@medusajs/icons"
import { Button, Container, Heading, IconButton, Input, Switch, Text, toast } from "@medusajs/ui"
import { useQuery, useQueryClient } from "@tanstack/react-query"
import { useCallback, useEffect, useRef, useState } from "react"
import { Link, useBlocker } from "react-router-dom"
import { arrange, cleanDesign, type Design, homeCode, NORMAL, OWN_SETS, OWN_TABS, PARTS, readable, readLink, SETS, TABS } from "../../../lib/design-options"
import { nameOf, type Section, TYPE } from "../../lib/homepage"
import { useCounts } from "../../lib/overview"
import { request } from "../../lib/request"

const same = (a: Design, b: Design) => Object.keys(NORMAL).every((k) => a[k] === b[k] || (k === "brand" && ![a.set, a.xset, b.set, b.xset].includes("brand")))
const FOCUS = "relative cursor-pointer focus-within:z-10 focus-within:shadow-borders-interactive-with-focus"
const HIDE = "absolute inset-0 h-full w-full cursor-pointer opacity-0"

/** Show, hide and reorder the homepage sections. */
const Sections = ({ list, onChange }: { list: Section[]; onChange: (l: Section[]) => void }) => {
  const [said, setSaid] = useState("")
  const move = (i: number, by: number) => {
    const l = [...list], [x] = l.splice(i, 1); l.splice(i + by, 0, x); onChange(l); setSaid(`${TYPE[x.type]?.label ?? x.type} is now ${i + by + 1} of ${l.length}`)
    // Keep the keyboard on the section that moved, on the other arrow when it has reached the end.
    requestAnimationFrame(() => { const [up, down] = document.querySelectorAll<HTMLButtonElement>(`#dsg-${x.key} [data-move]`), [a, b] = by < 0 ? [up, down] : [down, up]; (a.disabled ? b : a).focus() })
  }
  return (
    <div>
      <Text size="small" weight="plus">Sections below the slider</Text>
      <Text size="xsmall" className="text-ui-fg-subtle mb-2">These are the sections on your <Link to="/homepage" className="underline">Homepage</Link> page, where you change their words and products.</Text>
      <ul className="divide-y border-y">
        {list.map((s, i) => { const label = TYPE[s.type]?.label ?? s.type, name = `${label}: ${nameOf(s)}`; return (
          <li key={s.key} id={`dsg-${s.key}`} className="flex items-center gap-2 py-2">
            <Switch size="small" aria-label={`Show ${name}`} checked={s.visible} onCheckedChange={(visible) => onChange(list.map((x) => (x.key === s.key ? { ...x, visible } : x)))} />
            <div className={`min-w-0 flex-1 ${s.visible ? "" : "opacity-60"}`}><Text size="small" weight="plus">{label}</Text><Text size="xsmall" className="text-ui-fg-subtle truncate">{nameOf(s)}</Text></div>
            <IconButton data-move size="small" variant="transparent" aria-label={`Move ${name} up`} disabled={!i} onClick={() => move(i, -1)}><ArrowUpMini /></IconButton>
            <IconButton data-move size="small" variant="transparent" aria-label={`Move ${name} down`} disabled={i === list.length - 1} onClick={() => move(i, 1)}><ArrowDownMini /></IconButton>
          </li>) })}
      </ul>
      <span className="sr-only" role="status">{said}</span>
    </div>
  )
}

/** The real website in a frame. Unsaved choices are sent to it and show only there. */
const Preview = ({ d, show, at, note }: { d: Design; note?: string; at?: "foot"; show: "home" | "list" | "product" }) => {
  const site = useCounts().data?.store_url, frame = useRef<HTMLIFrameElement>(null), box = useRef<HTMLDivElement>(null), now = useRef(d)
  const [phone, setPhone] = useState(false), [ready, setReady] = useState(false), [late, setLate] = useState(false), [width, setWidth] = useState(0)
  const { data } = useQuery({ queryKey: ["design-sample"], queryFn: () => request<{ products: { handle: string; images: { id: string }[] | null }[] }>("/admin/products?limit=30&status[]=published&fields=handle,*images") })
  const sample = data && (data.products.find((p) => (p.images?.length ?? 0) > 3) ?? data.products[0])?.handle
  const path = show === "home" ? "/" : show === "list" || (data && !sample) ? "/products" : sample ? `/products/${sample}` : null
  const src = site && path ? new URL(path, site).href : undefined
  const send = useCallback(() => { if (site) frame.current?.contentWindow?.postMessage({ type: "etzin-design", design: now.current, at }, new URL(site).origin) }, [site, at])
  useEffect(() => { now.current = d; send() }, [d, send])
  useEffect(() => {
    if (!site) return
    const f = (e: MessageEvent) => { if (e.source === frame.current?.contentWindow && e.origin === new URL(site).origin && e.data?.type === "etzin-ready") { setReady(true); send() } }
    addEventListener("message", f)
    return () => removeEventListener("message", f)
  }, [site, send])
  useEffect(() => { setReady(false); setLate(false); const t = setTimeout(() => setLate(true), 15000); return () => clearTimeout(t) }, [src])
  useEffect(() => { const o = new ResizeObserver(([e]) => setWidth(e.contentRect.width)); if (box.current) o.observe(box.current); return () => o.disconnect() }, [])
  const real = phone ? 390 : 1280, scale = Math.min(1, width / real) || 1, height = phone ? 760 : Math.max(420, Math.min(760, window.innerHeight - 230))
  return (
    <Container className="flex flex-col gap-3 px-6 py-4 xl:sticky xl:top-3 xl:self-start">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div><Text size="small" weight="plus">Preview of your website</Text><Text size="xsmall" className="text-ui-fg-subtle">Unsaved choices show only here.{note && ` ${note}`}</Text></div>
        <div className="flex" role="group" aria-label="Preview size">
          {[false, true].map((x) => <Button key={String(x)} size="small" variant={phone === x ? "primary" : "secondary"} aria-pressed={phone === x} onClick={() => setPhone(x)}>{x ? "Phone" : "Computer"}</Button>)}
        </div>
      </div>
      <div ref={box} className="bg-ui-bg-subtle relative overflow-hidden border" style={{ height }}>
        {src && <iframe key={src} ref={frame} src={src} title="Preview of your website" className="absolute top-0 max-w-none border-0 bg-white" style={{ left: (width - real) / 2, width: real, height: height / scale, transform: `scale(${scale})`, transformOrigin: "top center" }} />}
        {!ready && <div className="bg-ui-bg-base absolute inset-x-0 bottom-0 border-t px-4 py-3" role="status"><Text size="small">{late ? "The preview could not connect to your website, so your choices do not show here. You can still save, then check the website." : "Opening your website…"}</Text></div>}
      </div>
    </Container>
  )
}

/** Choose how the website looks and is laid out. */
const DesignPage = () => {
  const client = useQueryClient()
  const { data, error } = useQuery({ queryKey: ["menus"], queryFn: () => request<{ menus: Record<string, unknown> }>("/admin/menus") })
  const [mine, setMine] = useState<Design | null>(null), [open, setTab] = useState(0), [busy, setBusy] = useState(false), [link, setLink] = useState(""), [wrong, setWrong] = useState("")
  const home = useQuery({ queryKey: ["homepage"], queryFn: () => request<{ sections: Section[] }>("/admin/homepage") }), sections = home.data?.sections ?? [], [code, setCode] = useState<string | null>(null)
  const saved = cleanDesign(data?.menus.design), d = mine ?? saved, restyled = !same(d, saved), list = arrange(sections, code ?? ""), now = homeCode(list), moved = now !== homeCode(sections), changed = restyled || moved
  const added = list.some((x) => x.visible && !sections.find((s) => s.key === x.key)?.visible)
  const block = useBlocker(({ currentLocation: a, nextLocation: b }) => changed && !busy && a.pathname !== b.pathname)
  useEffect(() => { if (block.state !== "blocked") return; if (window.confirm("Leave without saving this design?")) block.proceed(); else block.reset() }, [block])
  useEffect(() => { if (!changed) return; const f = (e: BeforeUnloadEvent) => e.preventDefault(); addEventListener("beforeunload", f); return () => removeEventListener("beforeunload", f) }, [changed])
  if (error) return <Container><Text>{(error as Error).message}</Text></Container>
  if (!data) return <Container><Text className="text-ui-fg-subtle">Loading…</Text></Container>
  // The Jewellery and Fashion designs have choices of their own.
  const own = d.style !== "classic", tabs = own ? OWN_TABS : TABS, tab = open, paint = own ? "xset" : "set", hidden = d.off ? d.off.split(".") : []
  // The design in use without any changes. The choices kept for the other designs stay as they are.
  const plain: Design = { ...d, ...Object.fromEntries(Object.entries(NORMAL).filter(([k]) => k !== "style" && k !== "brand" && own === (k[0] === "x" || k === "off"))) }
  const shown = list.length ? { ...d, home: now } : d
  const set = (c: Design) => setMine({ ...d, ...c })
  const save = async () => {
    setBusy(true)
    try {
      if (restyled) { await request("/admin/menus/design", d); await client.invalidateQueries({ queryKey: ["menus"] }); setMine(null) }
      if (moved) { await request("/admin/homepage/order", { ids: list.map((x) => x.id), hidden: list.filter((x) => !x.visible).map((x) => x.id) }); await client.invalidateQueries({ queryKey: ["homepage"] }); setCode(null) }
      toast.success("Design saved. The website changes in about a minute.")
    } catch (e) { toast.error((e as Error).message) } finally { setBusy(false) }
  }
  const use = () => {
    const x = readLink(link)
    if (!x) return setWrong("This link has no design in it. On the demo website, press Copy this design and paste that link here.")
    setMine({ ...x.design, brand: readable(x.design.brand) }); setCode(x.home || null); setLink(""); setWrong(""); toast.success("Design filled in. Check the preview, then save.")
  }
  const move = (e: React.KeyboardEvent) => { const s = e.key === "ArrowRight" ? 1 : e.key === "ArrowLeft" ? -1 : 0; if (!s) return; e.preventDefault(); const n = (tab + s + tabs.length) % tabs.length; setTab(n); document.getElementById(`dsg-t${n}`)?.focus() }
  return (
    <div className="flex flex-col gap-3">
      <Container className="flex flex-wrap items-center justify-between gap-3 px-6 py-4">
        <div><Heading>Design</Heading><Text size="small" className="text-ui-fg-subtle">How your website looks and is laid out.</Text></div>
        <div className="flex flex-wrap gap-2">
          {!same(d, plain) && <Button size="small" variant="transparent" onClick={() => setMine(plain)}>Back to the normal design</Button>}
          {changed && <Button size="small" variant="secondary" onClick={() => { setMine(null); setCode(null) }}>Undo changes</Button>}
          <Button size="small" isLoading={busy} disabled={!changed} onClick={save}>Save design</Button>
        </div>
      </Container>
      <Container className="flex flex-col gap-2 px-6 py-4">
        <label htmlFor="dsg-link"><Text size="small" weight="plus">Use a design link</Text><Text size="xsmall" className="text-ui-fg-subtle">Paste the link a client copied on the demo website with Copy this design.</Text></label>
        <form className="flex flex-wrap gap-2" onSubmit={(e) => { e.preventDefault(); use() }}>
          <div className="min-w-56 flex-1"><Input id="dsg-link" size="small" value={link} onChange={(e) => { setLink(e.target.value); setWrong("") }} placeholder="https://…?design=…" aria-invalid={!!wrong} aria-describedby={wrong ? "dsg-wrong" : undefined} autoComplete="off" /></div>
          <Button size="small" variant="secondary" type="submit" disabled={!link.trim()}>Fill in this design</Button>
        </form>
        {wrong && <Text id="dsg-wrong" size="small" className="text-ui-fg-error" role="alert">{wrong}</Text>}
      </Container>
      <div className="grid grid-cols-1 gap-3 xl:grid-cols-[400px_minmax(0,1fr)]">
        <Container className="p-0 xl:self-start">
          <div role="tablist" aria-label="What to change" className="flex overflow-x-auto border-b px-4" onKeyDown={move}>
            {tabs.map((t, i) => <button key={t.name} id={`dsg-t${i}`} type="button" role="tab" aria-selected={tab === i} aria-controls="dsg-p" tabIndex={tab === i ? 0 : -1} onClick={() => setTab(i)}
              className={`focus-visible:shadow-borders-interactive-with-focus whitespace-nowrap border-b-2 px-1.5 py-3 text-[13px] font-medium outline-none ${tab === i ? "border-ui-fg-base text-ui-fg-base" : "text-ui-fg-subtle border-transparent"}`}>{t.name}</button>)}
          </div>
          <div id="dsg-p" role="tabpanel" aria-labelledby={`dsg-t${tab}`} className="flex flex-col gap-5 px-6 py-5">
            {tab === 0 && <fieldset><legend className="mb-2 text-sm font-medium">Colours</legend>
              <div className="grid grid-cols-2 gap-2">{(own ? OWN_SETS : SETS).map((s) => { const on = d[paint] === s.value; return (
                <label key={s.value} className={`flex min-h-10 items-center gap-2 border px-2 py-1.5 text-[13px] leading-tight ${FOCUS} ${on ? "border-ui-fg-base bg-ui-bg-base-hover font-medium" : ""}`}>
                  <input type="radio" name="dsg-set" className={HIDE} checked={on} onChange={() => set({ [paint]: s.value })} />
                  <span className="flex shrink-0">{(s.value === "brand" ? [d.brand] : s.colours).map((c) => <i key={c} className="block h-5 w-2.5" style={{ background: c }} />)}</span>{s.name}
                </label>) })}</div>
              {!own && d.set === "shop" && <Text size="xsmall" className="text-ui-fg-subtle mt-2">Change each colour under <Link to="/colours" className="underline">Colours</Link>.</Text>}
              {d[paint] === "brand" && <div className="mt-2 flex items-center gap-3"><input type="color" aria-label="Brand colour" value={d.brand.toLowerCase()} onChange={(e) => set({ brand: readable(e.target.value) })} className="h-10 w-12 shrink-0 cursor-pointer border bg-transparent p-0.5" /><Text size="xsmall" className="text-ui-fg-subtle">{d.brand}. Light colours are darkened until white text on them can be read.</Text></div>}
            </fieldset>}
            {tabs[tab].sections && own && <fieldset><legend className="mb-2 text-sm font-medium">Homepage sections</legend><ul className="divide-y border-y">{PARTS[d.style].map(([k, name]) => <li key={k} className="flex items-center gap-3 py-2.5"><Switch size="small" aria-label={`Show ${name}`} checked={!hidden.includes(k)} onCheckedChange={(on) => set({ off: (on ? hidden.filter((x) => x !== k) : [...hidden, k]).join(".") })} /><Text size="small">{name}</Text></li>)}</ul></fieldset>}
            {tabs[tab].sections && !own && (home.error ? <Text size="small">{(home.error as Error).message}</Text> : home.data ? <Sections list={list} onChange={(l) => setCode(homeCode(l))} /> : <Text size="small" className="text-ui-fg-subtle">Loading…</Text>)}
            {tabs[tab].choices.map((c) => <fieldset key={c.key}><legend className="mb-2 text-sm font-medium">{c.title}</legend>
              <div className={c.boxes ? "grid grid-cols-2 gap-2" : "flex"}>{c.options.map(([v, name], i) => { const on = d[c.key] === v; return (
                <label key={v} className={`flex min-h-9 flex-1 items-center justify-center border px-2 py-1 text-center text-[13px] leading-tight ${i && !c.boxes ? "-ml-px" : ""} ${FOCUS} ${on ? "bg-ui-button-inverted text-ui-fg-on-inverted font-medium" : ""}`}>
                  <input type="radio" name={`dsg-${c.key}`} className={HIDE} checked={on} onChange={() => set({ [c.key]: v })} />{name}
                </label>) })}</div>
            </fieldset>)}
            {own && <Text size="small" className="text-ui-fg-subtle">Your products, <Link to="/slides" className="underline">slides</Link> and menus fill this design.</Text>}
          </div>
        </Container>
        <Preview d={shown} show={tabs[tab].show} at={tabs[tab].at} note={d.style !== saved.style ? "A new shop design and its choices appear here about a minute after you save." : added ? "Sections you have turned on appear about a minute after you save." : undefined} />
      </div>
    </div>
  )
}

export const config = defineRouteConfig({ label: "Design", icon: Adjustments, rank: 10.5 })
export default DesignPage
