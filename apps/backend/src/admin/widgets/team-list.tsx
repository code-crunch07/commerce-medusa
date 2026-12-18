import { defineWidgetConfig } from "@medusajs/admin-sdk"
import { Badge, Button, Container, Copy, Heading, Input, Text, toast, usePrompt } from "@medusajs/ui"
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query"
import { useState } from "react"
import { Link } from "react-router-dom"
import { day } from "../lib/customers"
import { Wait } from "../lib/empty"
import { request } from "../lib/request"
import { SimpleList } from "../lib/simple-list"

type Person = { id: string; email: string; first_name: string | null; last_name: string | null; created_at: string }
type Invite = { id: string; email: string; accepted: boolean; token?: string; expires_at: string }
const address = (t: string) => `${location.origin}${location.pathname.split("/settings")[0]}/invite?token=${encodeURIComponent(t)}`
/** Who can log in to the admin, and who has been invited. */
const Team = () => {
  const client = useQueryClient(), ask = usePrompt(), [email, setEmail] = useState("")
  const { data: people, error } = useQuery({ queryKey: ["team"], queryFn: () => request<{ users: Person[] }>("/admin/users?limit=100&order=created_at") }), { data: me } = useQuery({ queryKey: ["team", "me"], queryFn: () => request<{ user: Person }>("/admin/users/me") })
  const { data: asked } = useQuery({ queryKey: ["team", "invites"], queryFn: () => request<{ invites: Invite[] }>("/admin/invites?limit=100") }), { data: on } = useQuery({ queryKey: ["settings-overview"], queryFn: () => request<{ connected: string[] }>("/admin/settings-overview") }), mails = !!on?.connected.includes("brevo")
  const again = () => { for (const k of ["team", "users", "invites", "settings-overview"]) client.invalidateQueries({ queryKey: [k] }) }, onError = (e: Error) => toast.error(e.message)
  const invite = useMutation({ mutationFn: () => request("/admin/invites", { email: email.trim().toLowerCase() }), onSuccess: () => { again(); toast.success(mails ? `Invitation sent to ${email.trim()}` : "Invitation ready. Copy the link and send it yourself."); setEmail("") }, onError })
  const renew = useMutation({ mutationFn: (id: string) => request(`/admin/invites/${id}/resend`, {}), onSuccess: () => { again(); toast.success(mails ? "Sent again with a new link" : "New link ready. The old one no longer works.") }, onError })
  const remove = useMutation({ mutationFn: (path: string) => request(path, undefined, "DELETE"), onSuccess: again, onError })
  const drop = async (path: string, title: string, description: string, yes = "Remove", no = "Cancel") => { if (await ask({ title, description, confirmText: yes, cancelText: no })) remove.mutate(path) }
  const waiting = (asked?.invites ?? []).filter((i) => !i.accepted)
  return (
    <SimpleList name="team" link="Full table">{(toTable) => (
      <Container className="divide-y p-0">
        <div className="flex flex-wrap items-center justify-between gap-3 px-6 py-4"><div><Heading>Team</Heading><Text size="small" className="text-ui-fg-subtle">Everyone here can see and change the whole shop.</Text></div>{toTable}</div>
        <form className="etz-invite" onSubmit={(e) => { e.preventDefault(); invite.mutate() }}><label htmlFor="t-email"><Text weight="plus">Invite someone</Text><Text size="small" className="text-ui-fg-subtle">{mails ? "They get an email with a link to choose a password." : "You get a link to send them. To send it by email, connect Brevo under Integrations."}</Text></label><div className="flex gap-2"><Input id="t-email" type="email" maxLength={200} placeholder="name@example.com" value={email} onChange={(e) => setEmail(e.target.value)} /><Button type="submit" disabled={!email.trim()} isLoading={invite.isPending}>Invite</Button></div></form>
        {error ? <Text className="px-6 py-8">{error.message}</Text> : !people ? <Wait rows={2} /> : people.users.map((u) => { const name = [u.first_name, u.last_name].filter(Boolean).join(" "), own = u.id === me?.user.id; return (
          <div key={u.id} className="etz-row etz-team"><span className="etz-face" aria-hidden="true">{(name || u.email)[0].toUpperCase()}</span><div className="etz-who"><div className="flex flex-wrap items-center gap-2"><Link to={`/settings/users/${u.id}`} className="etz-name">{name || u.email}</Link>{own && <Badge size="2xsmall">You</Badge>}</div><Text size="small" className="text-ui-fg-subtle break-words">{name ? `${u.email}, joined ${day(u.created_at)}` : `Joined ${day(u.created_at)}`}</Text></div>
            {!own && me && <Button size="small" variant="secondary" onClick={() => drop(`/admin/users/${u.id}`, `Remove ${name || u.email}?`, "They can no longer log in to the admin.")}>Remove</Button>}</div>) })}
        {waiting.map((i) => { const old = new Date(i.expires_at).getTime() < Date.now(); return (
          <div key={i.id} className="etz-row etz-team"><span className="etz-face" aria-hidden="true">{i.email[0].toUpperCase()}</span><div className="etz-who"><Text weight="plus" className="break-words">{i.email}</Text><Text size="small" className="text-ui-fg-subtle">{old ? "The link has expired" : `Invited, link works until ${day(i.expires_at)}`}</Text></div>
            <div className="flex flex-wrap items-center gap-2">{!old && i.token && <Copy content={address(i.token)} asChild><Button size="small" variant="secondary">Copy link</Button></Copy>}<Button size="small" variant="secondary" onClick={() => renew.mutate(i.id)}>{mails ? "Send again" : "New link"}</Button><Button size="small" variant="transparent" onClick={() => drop(`/admin/invites/${i.id}`, `Cancel the invitation for ${i.email}?`, "Their link stops working.", "Cancel invitation", "Keep it")}>Cancel</Button></div></div>) })}
      </Container>
    )}</SimpleList>
  )
}

export const config = defineWidgetConfig({ zone: "user.list.before" })
export default Team
