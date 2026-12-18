import type { PickedProduct } from "./fields"

export type Kind = "product" | "image" | "deals" | "banner"
export type State = "live" | "hidden" | "scheduled" | "ended" | "no_product"
export type SlideFields = {
  kind: Kind; label: string; title: string; text: string; points: string[]; tone: "grey" | "cream"; visible: boolean
  product_id: string | null; image_url: string | null; mobile_image_url: string | null; overlay: "none" | "left" | "center"; ink: "dark" | "light"; link: string | null; button: string; starts_on: string | null; ends_on: string | null
}
export type Slide = SlideFields & { id: string; state: State; product: PickedProduct | null }
export const STATE: Record<State, { label: string; color: "green" | "grey" | "orange" | "red" }> = {
  live: { label: "Live", color: "green" }, hidden: { label: "Hidden", color: "grey" }, scheduled: { label: "Scheduled", color: "orange" }, ended: { label: "Ended", color: "grey" }, no_product: { label: "Product not for sale", color: "red" },
}
export const KIND: Record<Kind, { label: string; hint: string }> = {
  product: { label: "A product", hint: "The price, photo and link come from the product." },
  image: { label: "Your own photo", hint: "Upload a photo and choose where the button goes." },
  deals: { label: "Deals", hint: "Shows photos of your three biggest savings." },
  banner: { label: "Full picture", hint: "One picture fills the whole slide, such as a sale banner. The whole slide opens the link." },
}
export const NEW_SLIDE: SlideFields = { kind: "product", label: "", title: "", text: "", points: [], tone: "grey", visible: true, product_id: null, image_url: null, mobile_image_url: null, overlay: "none", ink: "dark", link: null, button: "View product", starts_on: null, ends_on: null }
export const day = (d: string) => new Date(d + "T00:00:00").toLocaleDateString("en-IN", { day: "numeric", month: "short", year: "numeric" })
