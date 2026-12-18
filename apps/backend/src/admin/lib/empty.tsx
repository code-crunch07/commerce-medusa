import { Text } from "@medusajs/ui"
import type { ComponentType } from "react"

/** Shown when a list has nothing in it yet. */
export const Empty = ({ icon: Icon, title, text }: { icon: ComponentType<{ className?: string }>; title: string; text?: string }) => (
  <div className="flex flex-col items-center gap-1 px-6 py-14 text-center">
    <span className="etz-empty"><Icon /></span>
    <Text weight="plus">{title}</Text>
    {text && <Text size="small" className="text-ui-fg-subtle max-w-sm">{text}</Text>}
  </div>
)

/** Grey bars while a list loads. */
export const Wait = ({ rows = 4 }: { rows?: number }) => <div role="status" aria-label="Loading" className="etz-wait">{Array.from({ length: rows }, (_, i) => <div key={i}><i /><i /></div>)}</div>
