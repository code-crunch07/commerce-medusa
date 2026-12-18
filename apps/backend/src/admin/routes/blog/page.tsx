import { defineRouteConfig } from "@medusajs/admin-sdk"
import { Newspaper } from "@medusajs/icons"
import { Button, Container, Heading, StatusBadge, Text } from "@medusajs/ui"
import { useQuery } from "@tanstack/react-query"
import { Link } from "react-router-dom"
import { request, when } from "../../lib/request"

export type Post = { id: string; handle: string; title: string; summary: string; cover: string | null; body?: string; author: string | null; published_at: string | null; updated_at: string }
export const stateOf = (p: Pick<Post, "published_at">) => !p.published_at ? { label: "Draft", color: "grey" as const } : new Date(p.published_at) > new Date() ? { label: `Goes live ${when(p.published_at)}`, color: "blue" as const } : { label: "Live", color: "green" as const }

/** Every blog post, with drafts and posts set for later. */
const BlogPage = () => {
  const { data, error } = useQuery({ queryKey: ["blog"], queryFn: () => request<{ posts: Post[] }>("/admin/blog") })
  return (
    <Container className="divide-y p-0">
      <div className="flex flex-wrap items-center justify-between gap-4 px-6 py-4">
        <div><Heading>Blog</Heading><Text size="small" className="text-ui-fg-subtle">Posts on the website at /blog. Changes appear in about a minute.</Text></div>
        <Button size="small" asChild><Link to="/blog/new">Write a post</Link></Button>
      </div>
      {error ? <Text className="px-6 py-8">{(error as Error).message}</Text> : !data ? <Text className="text-ui-fg-subtle px-6 py-8">Loading…</Text> : !data.posts.length
        ? <div className="px-6 py-10"><Text weight="plus">No posts yet</Text><Text size="small" className="text-ui-fg-subtle">Write about how to choose a cable, a setup idea or shop news. Posts help customers find you on Google.</Text></div>
        : data.posts.map((p) => {
          const s = stateOf(p)
          return (
            <Link key={p.id} to={`/blog/${p.id}`} className="flex items-center gap-4 px-6 py-4 hover:bg-ui-bg-base-hover focus-visible:bg-ui-bg-base-hover outline-none">
              <div className="h-14 w-20 shrink-0 bg-ui-bg-subtle">{p.cover && <img src={p.cover} alt="" className="h-full w-full object-cover" />}</div>
              <div className="min-w-0 flex-1">
                <Text weight="plus" className="truncate">{p.title}</Text>
                <Text size="small" className="text-ui-fg-subtle truncate">{p.summary || "No summary"}</Text>
              </div>
              <div className="flex flex-col items-end gap-1"><StatusBadge color={s.color}>{s.label}</StatusBadge><Text size="xsmall" className="text-ui-fg-muted">Edited {when(p.updated_at)}</Text></div>
            </Link>
          )
        })}
    </Container>
  )
}

export const config = defineRouteConfig({ label: "Blog", icon: Newspaper, rank: 12 })
export default BlogPage
