import { Text } from "@medusajs/ui"
import type { Campaign } from "./offers"
import { rupees } from "./quotes"

/** How much of a campaign's budget is gone. */
export const Budget = ({ of: b }: { of: Campaign["budget"] }) => {
  if (!b) return <Text size="small" className="text-ui-fg-subtle">No budget limit</Text>
  const money = b.type.startsWith("spend"), show = (n: number) => (money ? rupees(n) : n.toLocaleString("en-IN")), part = b.limit ? Math.min(100, (b.used / b.limit) * 100) : 100
  return <div><Text size="small">{show(b.used)} of {show(b.limit)} {money ? "given" : "uses"}</Text><div className="etz-meter" aria-hidden="true"><b style={{ width: `${part}%` }} /></div></div>
}
