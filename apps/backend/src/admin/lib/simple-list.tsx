import { Button, Text } from "@medusajs/ui"
import { type ReactNode, useState } from "react"

const read = (k: string) => { try { return localStorage.getItem(k) === "1" } catch { return false } }
/** Shows our list in place of Medusa's table, with a switch to that table for its filters and sorting. */
export function SimpleList({ name, link = "Filters and sorting", children }: { name: string; link?: string; children: (toTable: ReactNode) => ReactNode }) {
  const key = `etzin_${name}_table`, [table, setTable] = useState(() => read(key))
  const turn = (on: boolean) => { setTable(on); try { localStorage.setItem(key, on ? "1" : "0") } catch { /* private mode */ } }
  if (table) return <div className="etz-first flex items-center justify-between gap-3 px-1"><Text size="small" className="text-ui-fg-subtle">{link === "All details" ? link : "Full table"}</Text><Button size="small" variant="secondary" onClick={() => turn(false)}>{link === "All details" ? "Back to the simple page" : "Back to the simple list"}</Button></div>
  return <div className="etz-first etz-only">{children(<Button size="small" variant="transparent" onClick={() => turn(true)}>{link}</Button>)}</div>
}
