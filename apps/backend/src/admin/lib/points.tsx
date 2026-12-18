import { Button, Input, Text, toast } from "@medusajs/ui"
import { useMutation, useQueryClient } from "@tanstack/react-query"
import { useState } from "react"
import { Field } from "./fields"
import { request } from "./request"

export type Rules = { rate: number; min: number; share: number }
export type Entry = { id: string; kind: "earn" | "use" | "back" | "gift"; points: number; order_number: string | null; note: string | null; created_at: string }
export const whole = (n: number) => n.toLocaleString("en-IN")
export const reason = (e: Entry) => (e.kind === "gift" ? `${e.points > 0 ? "Added" : "Taken away"} by your team: ${e.note}` : `${{ earn: "Earned on", use: "Used on", back: "Returned from" }[e.kind]} order ${e.order_number ?? ""}`)
/** Gives or takes away points by hand. */
export const PointsForm = ({ id, have }: { id: string; have: number }) => {
  const client = useQueryClient(), [n, setN] = useState(""), [note, setNote] = useState(""), [less, setLess] = useState(false), points = Number(n) * (less ? -1 : 1), bad = less && Number(n) > have
  const save = useMutation({ mutationFn: () => request(`/admin/points/${id}`, { points, note }), onSuccess: () => { client.invalidateQueries({ queryKey: ["points"] }); setN(""); setNote(""); toast.success(less ? `${whole(-points)} points taken away` : `${whole(points)} points added`) }, onError: (e) => toast.error(e.message) })
  return (
    <form className="flex flex-col gap-4 px-6 py-5" onSubmit={(e) => { e.preventDefault(); if (points && note.trim() && !bad) save.mutate() }}>
      <div className="etz-pick" role="group" aria-label="Add or take away">{([[false, "Add points"], [true, "Take away points"]] as const).map(([k, l]) => <button key={l} type="button" aria-pressed={less === k} onClick={() => setLess(k)}>{l}</button>)}</div>
      <div className="grid gap-4 sm:grid-cols-[120px_1fr]"><Field id="p-n" label="Points" hint={bad ? `Only ${whole(have)} left.` : "1 point is ₹1."}><Input id="p-n" inputMode="numeric" autoComplete="off" maxLength={5} aria-invalid={bad} value={n} onChange={(e) => setN(e.target.value.replace(/\D/g, ""))} /></Field>
        <Field id="p-why" label="Reason" hint="The customer sees this."><Input id="p-why" autoComplete="off" maxLength={120} placeholder="Sorry for the late delivery" value={note} onChange={(e) => setNote(e.target.value)} /></Field></div>
      <Button type="submit" size="small" className="self-start" disabled={!points || !note.trim() || bad} isLoading={save.isPending}>{less ? "Take away" : "Add points"}</Button>
      <Text size="small" className="sr-only" aria-live="polite">{bad ? `Only ${whole(have)} points left.` : ""}</Text>
    </form>
  )
}
