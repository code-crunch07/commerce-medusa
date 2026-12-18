import { Button, Container, Heading, Input, Text } from "@medusajs/ui"
import { keepPreviousData, useQuery } from "@tanstack/react-query"
import type { ReactNode } from "react"
import { useSearchParams } from "react-router-dom"
import { Wait } from "./empty"
import { request } from "./request"

type Props<T> = { title: string; about: string; path: string; name: string; search: string; states: [string, string][]; waiting?: number; waitingOn?: string; actions?: ReactNode; /** More filters kept in the address, sent along with the rest. */ also?: string[]; className?: string; empty: (filtered: boolean) => ReactNode; children: (x: T) => ReactNode }
/** A searchable list with status tabs and pages. The tab, search and page stay in the address, so Back returns to the same place. */
export function List<T extends { id: string }>({ title, about, path, name, search, states, waiting, waitingOn = states[0][0], actions, also = [], className = "", empty, children }: Props<T>) {
  const [url, setUrl] = useSearchParams(), status = url.get("tab") ?? states[0][0], q = url.get("find") ?? "", offset = Math.max(0, Number(url.get("from")) || 0)
  const go = (x: Record<string, string>) => setUrl((u) => { const n = new URLSearchParams(u); for (const [k, v] of Object.entries({ from: "", ...x })) { if (v && v !== states[0][0]) n.set(k, v); else n.delete(k) } return n }, { replace: true })
  const params = new URLSearchParams({ offset: String(offset), ...(status !== "all" ? { status } : {}), ...(q.trim() ? { q: q.trim() } : {}), ...Object.fromEntries(also.flatMap((k) => { const v = url.get(k); return v ? [[k, v]] : [] })) }).toString()
  const { data, error } = useQuery({ queryKey: [name, params], queryFn: () => request<Record<string, T[]> & { count: number; limit: number }>(`${path}?${params}`), placeholderData: keepPreviousData })
  const rows = (data?.[name] ?? []) as T[], count = data?.count ?? 0, limit = data?.limit ?? 20
  const tabs = states.some(([k]) => k === "all") ? states : [...states, ["all", "All"]]
  return (
    <Container className={`divide-y p-0 ${className}`}>
      <div className="flex flex-wrap items-center justify-between gap-3 px-6 py-4">
        <div><Heading>{title}</Heading><Text size="small" className="text-ui-fg-subtle">{about}</Text></div>
        <div className="flex flex-wrap items-center gap-2 max-sm:w-full">
          <Input type="search" size="small" aria-label={`Search ${title.toLowerCase()}`} placeholder={search} className="w-64 max-sm:w-full" value={q} onChange={(e) => { go({ find: e.target.value }) }} />{actions}
        </div>
      </div>
      <div className="etz-tabs" role="group" aria-label="Status">{tabs.map(([k, l]) => <button key={k} type="button" aria-pressed={status === k} onClick={() => { go({ tab: k }) }}>{l}{k === waitingOn && !!waiting && <b>{waiting}</b>}</button>)}</div>
      {error ? <Text className="px-6 py-8">{error.message}</Text> : !data ? <Wait /> : !rows.length ? (offset ? <div className="px-6 py-8"><Button size="small" variant="secondary" onClick={() => go({})}>Back to the first page</Button></div> : empty(!!q.trim())) : rows.map(children)}
      {count > limit && (
        <div className="flex items-center justify-between px-6 py-4">
          <Text size="small" className="text-ui-fg-subtle">{offset + 1} to {Math.min(offset + limit, count)} of {count}</Text>
          <div className="flex gap-2"><Button size="small" variant="secondary" disabled={!offset} onClick={() => go({ from: offset > limit ? String(offset - limit) : "" })}>Previous</Button><Button size="small" variant="secondary" disabled={offset + limit >= count} onClick={() => go({ from: String(offset + limit) })}>Next</Button></div>
        </div>
      )}
    </Container>
  )
}
