import { request, when } from "./request"

export type QuoteStatus = "new" | "replied" | "ordered" | "closed"
export type Quote = {
  id: string; number: number; status: QuoteStatus; name: string; company: string; email: string; phone: string; pincode: string
  gstin: string | null; message: string | null; note: string | null; created_at: string
  items: { variant_id: string; product_id: string; title: string; option: string; sku: string; thumbnail: string | null; quantity: number; price: number | null }[]
}
export const STATUS: Record<QuoteStatus, { label: string; color: "blue" | "orange" | "green" | "grey" }> = {
  new: { label: "New", color: "blue" }, replied: { label: "Replied", color: "orange" }, ordered: { label: "Ordered", color: "green" }, closed: { label: "Closed", color: "grey" },
}
export const rupees = (n: number) => "₹" + n.toLocaleString("en-IN", { maximumFractionDigits: 2 })
export const api = <T,>(path: string, body?: unknown) => request<T>(`/admin/quotes${path}`, body)
export { when }
