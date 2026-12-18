import { Button, toast } from "@medusajs/ui"
import { useEffect, useRef, useState } from "react"
import { uploadPhoto } from "./request"

type Tool = { label: string; text: string; run: () => void; on?: () => boolean }

/**
 * A simple writing box for blog posts and product descriptions: headings, bold, lists, links and pictures.
 * The shop server cleans the HTML again when it is saved, so only these formats reach the website.
 */
export const RichEditor = ({ value, onChange, label, minHeight = 320 }: { value: string; onChange: (html: string) => void; label: string; minHeight?: number }) => {
  const box = useRef<HTMLDivElement>(null), file = useRef<HTMLInputElement>(null), [busy, setBusy] = useState(false), [, redraw] = useState(0)
  useEffect(() => { if (box.current && box.current.innerHTML !== value) box.current.innerHTML = value }, [value])
  const changed = () => { if (box.current) onChange(box.current.innerHTML); redraw((n) => n + 1) }
  const cmd = (name: string, arg?: string) => { box.current?.focus(); document.execCommand(name, false, arg); changed() }
  const block = (tag: string) => cmd("formatBlock", document.queryCommandValue("formatBlock").toLowerCase() === tag ? "p" : tag)
  const isBlock = (tag: string) => document.activeElement === box.current && document.queryCommandValue("formatBlock").toLowerCase() === tag
  const isOn = (name: string) => document.activeElement === box.current && document.queryCommandState(name)
  const link = () => {
    const url = window.prompt("Link address, for example https://etzin.in/products/... or /help", "https://")?.trim()
    if (!url) return
    if (!/^(https?:\/\/|\/|mailto:|tel:)/i.test(url)) { toast.error("Start the link with https://, / or mailto:"); return }
    cmd("createLink", url)
  }
  const picture = async (f?: File) => {
    if (!f) return
    setBusy(true)
    try {
      const url = await uploadPhoto(f), alt = window.prompt("Describe the picture in a few words, for people who cannot see it", "")?.trim() ?? ""
      box.current?.focus()
      document.execCommand("insertHTML", false, `<img src="${url.replace(/"/g, "&quot;")}" alt="${alt.replace(/[<>"&]/g, "")}"><p><br></p>`)
      changed()
    } catch (e) { toast.error((e as Error).message) } finally { setBusy(false); if (file.current) file.current.value = "" }
  }
  // Pasted text keeps its paragraphs but not its colours, fonts or hidden code.
  const paste = (e: React.ClipboardEvent) => {
    e.preventDefault()
    const t = e.clipboardData.getData("text/plain"), esc = (s: string) => s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;")
    document.execCommand("insertHTML", false, t.split(/\n{2,}/).map((p) => `<p>${esc(p).replace(/\n/g, "<br>")}</p>`).join(""))
    changed()
  }
  const tools: Tool[] = [
    { label: "Heading", text: "H2", run: () => block("h2"), on: () => isBlock("h2") },
    { label: "Small heading", text: "H3", run: () => block("h3"), on: () => isBlock("h3") },
    { label: "Bold", text: "B", run: () => cmd("bold"), on: () => isOn("bold") },
    { label: "Italic", text: "I", run: () => cmd("italic"), on: () => isOn("italic") },
    { label: "Bulleted list", text: "• List", run: () => cmd("insertUnorderedList"), on: () => isOn("insertUnorderedList") },
    { label: "Numbered list", text: "1. List", run: () => cmd("insertOrderedList"), on: () => isOn("insertOrderedList") },
    { label: "Quote", text: "Quote", run: () => block("blockquote"), on: () => isBlock("blockquote") },
    { label: "Link", text: "Link", run: link },
    { label: "Remove link", text: "Unlink", run: () => cmd("unlink") },
    { label: "Remove formatting", text: "Clear", run: () => { cmd("removeFormat"); block("p") } },
  ]
  return (
    <div className="border">
      <div role="toolbar" aria-label={`${label} formatting`} className="flex flex-wrap items-center gap-1 border-b bg-ui-bg-subtle p-1.5">
        {tools.map((t) => <button key={t.label} type="button" title={t.label} aria-label={t.label} aria-pressed={t.on ? t.on() : undefined} onMouseDown={(e) => e.preventDefault()} onClick={t.run}
          className={`min-h-8 px-2.5 text-sm ${t.text === "B" ? "font-bold" : t.text === "I" ? "italic" : ""} ${t.on?.() ? "bg-ui-bg-base shadow-borders-base" : "hover:bg-ui-bg-base"}`}>{t.text}</button>)}
        <span className="flex-1" />
        <input ref={file} type="file" accept="image/png,image/jpeg,image/webp" className="sr-only" aria-label="Add a picture" onChange={(e) => picture(e.target.files?.[0])} />
        <Button type="button" size="small" variant="secondary" isLoading={busy} onMouseDown={(e) => e.preventDefault()} onClick={() => file.current?.click()}>Add picture</Button>
      </div>
      <div ref={box} contentEditable role="textbox" aria-multiline="true" aria-label={label} suppressContentEditableWarning onInput={changed} onKeyUp={() => redraw((n) => n + 1)} onMouseUp={() => redraw((n) => n + 1)} onPaste={paste}
        className="etz-rich px-4 py-3 outline-none focus-visible:shadow-borders-interactive-with-focus" style={{ minHeight }} />
    </div>
  )
}
