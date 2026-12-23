import { shopName } from "./brand"
import { Button } from "@medusajs/ui"

export type Customer = { id: string; name: string; email: string; phone: string; city: string; company: string; gstin: string; account: boolean; since: string; orders: number; spent: number; tests: number; last: string | null }
export const day = (d: string) => new Date(d).toLocaleDateString("en-IN", { day: "numeric", month: "short", year: "numeric" })
/** WhatsApp, Call and Email, with the first lines written already. */
export const ContactButtons = ({ phone, email, name, about, subject }: { phone?: string | null; email?: string | null; name?: string | null; about: string; subject: string }) => {
  const n = (phone ?? "").replace(/\D/g, ""), full = n.length === 10 ? `91${n}` : n
  const to = (href: string, label: string, out = false) => <Button size="small" variant="secondary" asChild><a href={href} {...(out ? { target: "_blank", rel: "noopener noreferrer" } : {})}>{label}</a></Button>
  return <div className="flex flex-wrap gap-2">
    {full && to(`https://wa.me/${full}?text=${encodeURIComponent(`Hello${name ? ` ${name}` : ""}, this is ${shopName()}${about}.`)}`, "WhatsApp", true)}
    {full && to(`tel:+${full}`, "Call")}
    {email && to(`mailto:${encodeURIComponent(email)}?subject=${encodeURIComponent(subject)}`, "Email")}
  </div>
}
