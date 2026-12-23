import type { PickedProduct } from "./fields"

export type MenuLink = { label: string; url: string | null; visible: boolean }
export type CatItem = { handle: string; label: string; bar: boolean; visible: boolean; type_order: string[]; hidden_types: string[]; product_id: string | null }
export type Hours = Record<"weekdays" | "saturday" | "sunday", [string, string] | null>
export type Menus = {
  shop: { name: string; type: "electronics" | "jewellery" | "fashion" }
  contact: { whatsapp: string; phone: string; email: string; address: string[]; landmark: string; map: string | null; hours: Hours; social: Record<"instagram" | "youtube" | "facebook", string | null> }
  offer: { visible: boolean; code: string; text: string }
  top: { text: string; offer: string; code: string | null; links: MenuLink[] }
  main: { links: MenuLink[] }
  phone: { first: MenuLink[]; last: MenuLink[] }
  footer: { columns: { title: string; links: MenuLink[] }[]; legal: MenuLink[] }
  categories: { items: CatItem[] }
}
export type Key = keyof Menus
export type MenuCategory = { handle: string; name: string; types: { name: string; count: number }[] }
export type MenuData = { menus: Menus; categories: MenuCategory[]; collections: string[]; products: PickedProduct[] }
export const MENU: Record<Key, { label: string; about: string }> = {
  shop: { label: "Shop name and type", about: "The name is used on the website, in emails and in messages to customers. The type sets the wording, filters, price steps and guides of the website." },
  contact: { label: "Contact details", about: "Your numbers, email, address, opening hours and social pages. Used in the footer, Contact page, chat, WhatsApp buttons and emails." },
  offer: { label: "Offer code", about: "The code shown on the Deals page, in the cart and by the chat. The top bar and homepage banners have their own." },
  top: { label: "Top bar", about: "The thin bar at the very top: your message, offer and links. Phones show only the message and offer." },
  categories: { label: "Categories and mega menus", about: "Which categories show in the menus, their order, and what each panel contains." },
  main: { label: "Main menu links", about: "The links on the right of the main menu, such as New and Deals." },
  phone: { label: "Phone menu", about: "The links above and below the categories in the phone menu." },
  footer: { label: "Footer", about: "The four link columns and the small links at the bottom." },
}
export const SHOP_TYPES = { electronics: "Electronics and accessories", jewellery: "Jewellery", fashion: "Clothes and fashion" }
const shown = (l: MenuLink[]) => l.filter((x) => x.visible).map((x) => x.label)
export const summary = (m: Menus, k: Key) => (k === "shop" ? [m.shop.name, SHOP_TYPES[m.shop.type]] : k === "contact" ? [m.contact.whatsapp, m.contact.phone, m.contact.email, ...m.contact.address] : k === "offer" ? [m.offer.code, m.offer.text, m.offer.visible ? "" : "hidden"] : k === "top" ? [m.top.text, m.top.offer, ...shown(m.top.links)] : k === "main" ? shown(m.main.links) : k === "phone" ? [...shown(m.phone.first), ...shown(m.phone.last)] : k === "footer" ? m.footer.columns.map((c) => c.title) : m.categories.items.filter((i) => i.visible).map((i) => i.label)).filter(Boolean).join(", ")
/** The product types of a category in menu order: the chosen order first, then any others. */
export const typesOf = (c: MenuCategory | undefined, i: CatItem) => { const n = c?.types.map((t) => t.name) ?? []; return [...i.type_order.filter((x) => n.includes(x)), ...n.filter((x) => !i.type_order.includes(x))] }
export const PAGES = ["/products", "/deals", "/new", "/guides", "/business", "/about", "/contact", "/help", "/help/shipping", "/help/returns", "/help/payments", "/track", "/account", "/wishlist", "/whatsapp"]
