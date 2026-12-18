import { defineRouteConfig } from "@medusajs/admin-sdk"
import { Star, StarSolid, XMarkMini } from "@medusajs/icons"
import { Button, Container, StatusBadge, Text, Textarea, toast } from "@medusajs/ui"
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query"
import { useState } from "react"
import { Link, useSearchParams } from "react-router-dom"
import { Empty } from "../../lib/empty"
import { Shot } from "../../lib/groups"
import { List } from "../../lib/list"
import { COUNTS, useCounts } from "../../lib/overview"
import { request, when } from "../../lib/request"

type Review = { id: string; status: "pending" | "approved" | "rejected"; product_id: string; product_title: string; product: { thumbnail: string | null } | null; order_id: string; name: string; rating: number; title: string | null; body: string; photos: string[] | null; reply: string | null; created_at: string }
type Summary = { stars: { rating: number; count: number }[]; whatsapp: string }
const STATE = { pending: ["To check", "orange"], approved: ["Published", "green"], rejected: ["Hidden", "grey"] } as const
const useSummary = () => useQuery({ queryKey: ["reviews", "summary"], queryFn: () => request<Summary>("/admin/reviews/summary") }).data
const Stars = ({ n }: { n: number }) => <span role="img" aria-label={`${n} out of 5 stars`} className="etz-stars">{[1, 2, 3, 4, 5].map((i) => (i <= n ? <StarSolid key={i} /> : <Star key={i} />))}</span>

/** The rating customers see, and how many gave each number of stars. A bar opens those reviews. */
const Rating = () => {
  const s = useSummary(), [url, setUrl] = useSearchParams(), on = url.get("stars"), product = url.get("product")
  const set = (x: Record<string, string>) => setUrl((u) => { const n = new URLSearchParams(u); n.delete("from"); for (const [k, v] of Object.entries(x)) { if (v) n.set(k, v); else n.delete(k) } return n }, { replace: true })
  const total = s?.stars.reduce((a, x) => a + x.count, 0) ?? 0, of = (n: number) => s?.stars.find((x) => x.rating === n)?.count ?? 0
  return <>
    {total > 0 && <Container className="etz-rating p-0">
      <div><b>{(s!.stars.reduce((a, x) => a + x.rating * x.count, 0) / total).toFixed(1)}</b><Text size="small" className="text-ui-fg-subtle">out of 5, from {total} published review{total === 1 ? "" : "s"}</Text></div>
      <ul>{[5, 4, 3, 2, 1].map((n) => <li key={n}><button type="button" aria-pressed={on === String(n)} aria-label={`${of(n)} review${of(n) === 1 ? "" : "s"} with ${n} star${n === 1 ? "" : "s"}`} onClick={() => set(on === String(n) ? { stars: "" } : { stars: String(n), tab: "approved" })}><span>{n}<StarSolid /></span><i><b style={{ width: `${(of(n) / total) * 100}%` }} /></i><span>{of(n)}</span></button></li>)}</ul>
    </Container>}
    {(on || product) && <div className="flex flex-wrap gap-2 px-1">{on && <Button size="small" variant="secondary" onClick={() => set({ stars: "" })}>Only {on} star{on === "1" ? "" : "s"}<XMarkMini /></Button>}{product && <Button size="small" variant="secondary" onClick={() => set({ product: "" })}>Only one product<XMarkMini /></Button>}</div>}
  </>
}

const Row = ({ r }: { r: Review }) => {
  const client = useQueryClient(), [reply, setReply] = useState<string | null>(null), s = useSummary(), first = r.name.replace(/ [^ ]\.$/, ""), hello = first === "Customer" ? "" : `, ${first}`
  const save = useMutation({
    mutationFn: (b: { status?: Review["status"]; reply?: string }) => request(`/admin/reviews/${r.id}`, b),
    onSuccess: (_, b) => { client.invalidateQueries({ queryKey: ["reviews"] }); client.invalidateQueries({ queryKey: COUNTS }); setReply(null); toast.success(b.status === "approved" ? "Published. It shows on the website within a minute." : b.status === "rejected" ? "Hidden. It is under the Hidden tab." : r.status === "approved" ? "Saved. The website updates within a minute." : "Reply saved. It shows once you publish the review.") }, onError: (e) => toast.error(e.message),
  })
  const starters: [string, string][] = r.rating >= 4 ? [["Say thanks", `Thank you for your review${hello}. We are glad it works well for you.`]] : [["Offer help", `We are sorry it did not work as you hoped${hello}. Please message us on WhatsApp${s ? ` at ${s.whatsapp}` : ""} with your order number, so we can help.`]]
  const id = `reply-${r.id}`
  return (
    <article className="etz-review">
      <Shot src={r.product?.thumbnail} />
      <div className="flex min-w-0 flex-1 flex-col gap-3">
        <div className="flex flex-wrap items-center justify-between gap-x-4 gap-y-1"><div className="flex flex-wrap items-center gap-3"><Stars n={r.rating} /><StatusBadge color={STATE[r.status][1]}>{STATE[r.status][0]}</StatusBadge></div><Text size="small" className="text-ui-fg-subtle">{when(r.created_at)}</Text></div>
        <div>{r.title && <Text weight="plus">{r.title}</Text>}<Text className="whitespace-pre-wrap break-words">{r.body}</Text></div>
        {!!r.photos?.length && <div className="flex flex-wrap gap-2">{r.photos.map((p, i) => <a key={p} href={p} target="_blank" rel="noopener noreferrer"><img src={p} alt={`Photo ${i + 1} from ${r.name}`} loading="lazy" className="size-20 border object-cover" /></a>)}</div>}
        <Text size="small" className="text-ui-fg-subtle">{r.name} on {r.product ? <Link className="text-ui-fg-interactive" to={`/products/${r.product_id}`}>{r.product_title}</Link> : `${r.product_title} (deleted)`}. <Link className="text-ui-fg-interactive" to={`/orders/${r.order_id}`}>See the order</Link> or <Link className="text-ui-fg-interactive" to={`/reviews?tab=all&product=${r.product_id}`}>all reviews of this product</Link>.</Text>
        {reply === null ? r.reply && <div className="etz-check"><Text size="small" weight="plus">Your reply</Text><Text size="small" className="whitespace-pre-wrap break-words">{r.reply}</Text></div>
          : <div className="etz-adding flex flex-col gap-3 p-4">
            <div className="flex flex-wrap items-center justify-between gap-2"><label htmlFor={id} className="text-sm font-medium">Your reply, shown under the review</label>{starters.map(([l, t]) => <Button key={l} size="small" variant="secondary" onClick={() => { setReply(t); document.getElementById(id)?.focus() }}>{l}</Button>)}</div>
            <Textarea id={id} autoFocus rows={3} maxLength={1000} value={reply} onChange={(e) => setReply(e.target.value)} />
            <div className="flex flex-wrap gap-2">{r.status === "pending" && <Button size="small" disabled={!reply.trim()} isLoading={save.isPending} onClick={() => save.mutate({ status: "approved", reply })}>Publish with reply</Button>}<Button size="small" variant={r.status === "pending" ? "secondary" : "primary"} disabled={save.isPending || reply.trim() === (r.reply ?? "")} onClick={() => save.mutate({ reply })}>{r.reply && !reply.trim() ? "Remove reply" : "Save reply"}</Button><Button size="small" variant="transparent" onClick={() => setReply(null)}>Cancel</Button></div>
          </div>}
        {reply === null && <div className="flex flex-wrap gap-2">
          {r.status !== "approved" && <Button size="small" variant={r.status === "pending" ? "primary" : "secondary"} disabled={save.isPending} onClick={() => save.mutate({ status: "approved" })}>Publish</Button>}
          <Button size="small" variant="secondary" onClick={() => setReply(r.reply ?? "")}>{r.reply ? "Edit reply" : "Reply"}</Button>
          {r.status !== "rejected" && <Button size="small" variant="transparent" disabled={save.isPending} onClick={() => save.mutate({ status: "rejected" })}>Hide</Button>}
        </div>}
      </div>
    </article>
  )
}
const ReviewsPage = () => {
  const { data } = useCounts()
  return (
    <div className="flex flex-col gap-3">
      <Rating />
      <List<Review> waiting={data?.reviews} also={["stars", "product"]} title="Reviews" about="Only customers with a delivered order can write one. Nothing shows on your website until you publish it." path="/admin/reviews" name="reviews" search="Product, name or text" states={[["pending", "To check"], ["approved", "Published"], ["rejected", "Hidden"]]}
        empty={(f) => <Empty icon={Star} title={f ? "No reviews match" : "No reviews here"} text={f ? "Try another word, or open All." : "New reviews from your product pages appear here."} />}>{(r) => <Row key={r.id} r={r} />}</List>
    </div>
  )
}
export const config = defineRouteConfig({ label: "Reviews", icon: Star, rank: 4 })
export default ReviewsPage
