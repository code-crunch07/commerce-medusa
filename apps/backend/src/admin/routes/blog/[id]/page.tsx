import { shopName } from "../../../lib/brand"
import { Button, Container, Heading, Input, Label, StatusBadge, Switch, Text, Textarea, toast, usePrompt } from "@medusajs/ui"
import { useQuery, useQueryClient } from "@tanstack/react-query"
import { useEffect, useRef, useState } from "react"
import { Link, useNavigate, useParams } from "react-router-dom"
import { RichEditor } from "../../../lib/rich-editor"
import { request, uploadPhoto, when } from "../../../lib/request"
import { useCounts } from "../../../lib/overview"
import { type Post, stateOf } from "../page"

type Form = { title: string; handle: string; summary: string; cover: string | null; body: string; author: string; published: boolean; later: string }
const EMPTY: Form = { title: "", handle: "", summary: "", cover: null, body: "", author: "", published: false, later: "" }
const local = (d: string | null) => { if (!d) return ""; const x = new Date(d); x.setMinutes(x.getMinutes() - x.getTimezoneOffset()); return x.toISOString().slice(0, 16) }

/** Write or change one post. */
const PostPage = () => {
  const { id = "new" } = useParams(), isNew = id === "new", navigate = useNavigate(), client = useQueryClient(), prompt = usePrompt()
  const { data, error } = useQuery({ queryKey: ["blog", id], queryFn: () => request<{ post: Post & { body: string } }>(`/admin/blog/${id}`), enabled: !isNew })
  const site = useCounts().data?.store_url
  const [f, setF] = useState<Form | null>(isNew ? EMPTY : null), [saving, setSaving] = useState(false), [busy, setBusy] = useState(false), [dirty, setDirty] = useState(false), cover = useRef<HTMLInputElement>(null)
  useEffect(() => { if (data) setF({ title: data.post.title, handle: data.post.handle, summary: data.post.summary, cover: data.post.cover, body: data.post.body, author: data.post.author ?? "", published: !!data.post.published_at, later: data.post.published_at && new Date(data.post.published_at) > new Date() ? local(data.post.published_at) : "" }) }, [data])
  useEffect(() => { if (!dirty) return; const warn = (e: BeforeUnloadEvent) => e.preventDefault(); addEventListener("beforeunload", warn); return () => removeEventListener("beforeunload", warn) }, [dirty])
  const set = (p: Partial<Form>) => { setF((x) => x && { ...x, ...p }); setDirty(true) }
  if (error) return <Container><Text>{(error as Error).message}</Text></Container>
  if (!f) return <Container><Text className="text-ui-fg-subtle">Loading…</Text></Container>
  const save = async () => {
    setSaving(true)
    try {
      const { post } = await request<{ post: Post }>(isNew ? "/admin/blog" : `/admin/blog/${id}`, { title: f.title, handle: f.handle, summary: f.summary, cover: f.cover, body: f.body, author: f.author || null, published: f.published, published_at: f.published && f.later ? new Date(f.later).toISOString() : null })
      setDirty(false); client.invalidateQueries({ queryKey: ["blog"] })
      toast.success(post.published_at ? (new Date(post.published_at) > new Date() ? `Saved. It goes live ${when(post.published_at)}.` : "Saved. It shows on the website in about a minute.") : "Draft saved. Only you can see it.")
      if (isNew) navigate(`/blog/${post.id}`, { replace: true })
    } catch (e) { toast.error((e as Error).message) } finally { setSaving(false) }
  }
  const remove = async () => {
    if (!(await prompt({ title: "Delete this post?", description: `"${f.title}" leaves the website and cannot be brought back.`, confirmText: "Delete", cancelText: "Keep it" }))) return
    try { await request(`/admin/blog/${id}`, undefined, "DELETE"); setDirty(false); client.invalidateQueries({ queryKey: ["blog"] }); toast.success("Post deleted."); navigate("/blog") } catch (e) { toast.error((e as Error).message) }
  }
  const upload = async (file?: File) => { if (!file) return; setBusy(true); try { set({ cover: await uploadPhoto(file) }) } catch (e) { toast.error((e as Error).message) } finally { setBusy(false); if (cover.current) cover.current.value = "" } }
  const s = data ? stateOf(data.post) : null
  return (
    <div className="flex flex-col gap-3">
      <Container className="flex flex-wrap items-center justify-between gap-3 px-6 py-4">
        <div className="flex items-center gap-3"><Link to="/blog" className="text-ui-fg-subtle text-sm hover:text-ui-fg-base">Blog</Link><span className="text-ui-fg-muted">/</span><Heading>{isNew ? "New post" : f.title || "Untitled"}</Heading>{s && <StatusBadge color={s.color}>{s.label}</StatusBadge>}</div>
        <div className="flex gap-2">
          {!isNew && site && data?.post.published_at && new Date(data.post.published_at) <= new Date() && <Button size="small" variant="transparent" asChild><a href={`${site}/blog/${data.post.handle}`} target="_blank" rel="noopener noreferrer">View on website</a></Button>}
          {!isNew && <Button size="small" variant="secondary" onClick={remove}>Delete</Button>}
          <Button size="small" isLoading={saving} onClick={save}>{f.published ? "Save" : "Save draft"}</Button>
        </div>
      </Container>
      <div className="grid gap-3 lg:grid-cols-[1fr_320px]">
        <Container className="flex flex-col gap-4 px-6 py-5">
          <div className="flex flex-col gap-1.5"><Label htmlFor="pt">Title</Label><Input id="pt" value={f.title} maxLength={120} onChange={(e) => set({ title: e.target.value })} placeholder="How to choose the right HDMI cable" /></div>
          <div className="flex flex-col gap-1.5"><Label id="pb">Post</Label><RichEditor label="Post" value={f.body} onChange={(body) => set({ body })} minHeight={420} /></div>
        </Container>
        <div className="flex flex-col gap-3">
          <Container className="flex flex-col gap-3 px-6 py-5">
            <div className="flex items-center justify-between gap-3"><Label htmlFor="pp">Show on the website</Label><Switch id="pp" checked={f.published} onCheckedChange={(v) => set({ published: v })} /></div>
            {f.published && <div className="flex flex-col gap-1.5"><Label htmlFor="pl">Go live later <span className="text-ui-fg-muted font-normal">(optional)</span></Label><Input id="pl" type="datetime-local" value={f.later} onChange={(e) => set({ later: e.target.value })} /><Text size="xsmall" className="text-ui-fg-subtle">Leave empty to show it now.</Text></div>}
          </Container>
          <Container className="flex flex-col gap-3 px-6 py-5">
            <Label>Cover picture</Label>
            <div className="flex aspect-[16/9] items-center justify-center border bg-ui-bg-subtle">{f.cover ? <img src={f.cover} alt="Cover" className="h-full w-full object-cover" /> : <Text size="small" className="text-ui-fg-muted">No cover</Text>}</div>
            <input ref={cover} type="file" accept="image/png,image/jpeg,image/webp" className="sr-only" aria-label="Upload cover picture" onChange={(e) => upload(e.target.files?.[0])} />
            <div className="flex gap-2"><Button size="small" variant="secondary" isLoading={busy} onClick={() => cover.current?.click()}>{f.cover ? "Replace" : "Upload"}</Button>{f.cover && <Button size="small" variant="transparent" onClick={() => set({ cover: null })}>Remove</Button>}</div>
            <Text size="xsmall" className="text-ui-fg-subtle">Wide pictures work best, about 1600 by 900 pixels.</Text>
          </Container>
          <Container className="flex flex-col gap-4 px-6 py-5">
            <div className="flex flex-col gap-1.5"><Label htmlFor="ps">Summary</Label><Textarea id="ps" rows={3} maxLength={300} value={f.summary} onChange={(e) => set({ summary: e.target.value })} placeholder="Shown on the blog page and on Google. Leave empty to use the start of the post." /></div>
            <div className="flex flex-col gap-1.5"><Label htmlFor="ph">Web address</Label><div className="flex items-center gap-1"><Text size="small" className="text-ui-fg-muted">/blog/</Text><Input id="ph" size="small" value={f.handle} onChange={(e) => set({ handle: e.target.value.toLowerCase().replace(/\s+/g, "-") })} placeholder="made from the title" /></div></div>
            <div className="flex flex-col gap-1.5"><Label htmlFor="pa">Written by <span className="text-ui-fg-muted font-normal">(optional)</span></Label><Input id="pa" maxLength={60} value={f.author} onChange={(e) => set({ author: e.target.value })} placeholder={`${shopName()} team`} /></div>
          </Container>
        </div>
      </div>
    </div>
  )
}

export default PostPage
