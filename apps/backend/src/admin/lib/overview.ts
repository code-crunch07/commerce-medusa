import { useQuery } from "@tanstack/react-query"
import { request } from "./request"

export type Overview = {
  name: string; quotes: number; messages: number; reviews: number; returns: number; visits: number; to_ship: number; sold_out: number; payments: boolean; emails: boolean; courier: boolean; invoices: boolean
  best: { id: string; title: string; thumbnail: string | null; quantity: number; total: number }[]
  sales: { total: number; orders: number; tests: number; before: number; days: { day: string; total: number; orders: number }[] }
  recent: { id: string; number: number; created_at: string; total: number; test: boolean; customer: string; state: string }[]
  no_photo: { id: string; title: string }[]
}
export const COUNTS = ["overview", "counts"]
export const useCounts = () => useQuery({ queryKey: COUNTS, queryFn: () => request<{ quotes: number; messages: number; reviews: number; returns: number; visits: number; store_url: string }>("/admin/overview/counts"), refetchInterval: 60_000 })
export const useOverview = () => useQuery({ queryKey: ["overview"], queryFn: () => request<Overview>("/admin/overview"), staleTime: 0 })
export const SHIPPING: Record<string, { label: string; color: "orange" | "blue" | "green" | "grey" | "red" }> = {
  not_fulfilled: { label: "To pack", color: "orange" }, partially_fulfilled: { label: "Partly packed", color: "orange" }, fulfilled: { label: "Packed", color: "blue" },
  partially_shipped: { label: "Partly shipped", color: "blue" }, shipped: { label: "Shipped", color: "blue" }, partially_delivered: { label: "Partly delivered", color: "blue" }, delivered: { label: "Delivered", color: "green" }, canceled: { label: "Cancelled", color: "grey" },
}
export const PAYMENT: Record<string, { label: string; color: "orange" | "green" | "grey" | "red" }> = {
  captured: { label: "Paid", color: "green" }, partially_captured: { label: "Partly paid", color: "orange" }, authorized: { label: "Not collected", color: "orange" }, partially_authorized: { label: "Not collected", color: "orange" }, awaiting: { label: "Not paid", color: "orange" }, not_paid: { label: "Not paid", color: "orange" },
  requires_action: { label: "Not paid", color: "orange" }, refunded: { label: "Refunded", color: "grey" }, partially_refunded: { label: "Partly refunded", color: "orange" }, canceled: { label: "Not paid", color: "grey" },
}
