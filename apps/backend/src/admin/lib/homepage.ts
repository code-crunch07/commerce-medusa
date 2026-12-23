export type Banner = { kind: "link" | "code"; title: string; text: string; tone: "grey" | "cream"; button: string; link: string | null; product_id: string | null; image_url: string | null; code: string | null }
export type Settings = { items?: { title: string; text: string }[]; product_ids?: string[]; source?: string; category?: string | null; background?: string; button?: string; link?: string | null; banners?: Banner[] }
export type Section = { id: string; key: string; type: string; title: string; text: string; visible: boolean; can_delete: boolean; settings: Settings }

/** What each section is called in the admin, and what it does by itself. */
export const TYPE: Record<string, { label: string; about: string; text?: boolean }> = {
  trust: { label: "Promises", about: "The four short promises under the slider." },
  categories: { label: "Categories", about: "All your categories with a photo and product count." },
  popular: { label: "Popular products", about: "Tabs for best sellers, trending and new products." },
  finder: { label: "Adapter finder", about: "Lets customers pick two ports.", text: true },
  savings: { label: "Biggest savings", about: "Products with the largest rupee savings.", text: true },
  ranges: { label: "Browse the range", about: "Tabs for your first five categories." },
  small: { label: "Under ₹499", about: "Four products from different categories that start at ₹499 or less." },
  setups: { label: "Setups", about: "Rooms and projects, such as home theatre.", text: true },
  pro: { label: "Pro AV", about: "KVM and Pro AV products from ₹10,000, with a quote button.", text: true },
  recent: { label: "Recently viewed", about: "Shown only to customers who have opened at least five products." },
  guides: { label: "Buying guides", about: "Links to your buying guides." },
  products: { label: "Product row", about: "A row of products you choose.", text: true },
  banners: { label: "Banners", about: "One to three banners side by side." },
}
export const SOURCES: Record<string, string> = { picked: "Products I choose", best: "Best sellers", new: "New products", savings: "Biggest savings", category: "A category" }
export const NEW_BANNER: Banner = { kind: "link", title: "", text: "", tone: "grey", button: "Shop now", link: null, product_id: null, image_url: null, code: null }
export const newSection = (type: string): Section => ({ id: "", key: "", type, title: "", text: "", visible: true, can_delete: true, settings: type === "banners" ? { banners: [{ ...NEW_BANNER }] } : { source: "picked", category: null, product_ids: [], background: "white", button: "", link: null } })
export const nameOf = (s: Section) => s.title || s.settings.banners?.map((b) => b.title).join(", ") || s.settings.items?.map((i) => i.title).join(", ") || ""
