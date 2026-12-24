/* eslint-disable @typescript-eslint/no-explicit-any */
/* Browser calls to Medusa's store API. The publishable key is meant to be public. */
const URL_ = process.env.NEXT_PUBLIC_MEDUSA_URL!, KEY = process.env.NEXT_PUBLIC_MEDUSA_KEY!;
const FIELDS = "fields=+completed_at,*items,+items.variant.metadata,+items.variant.manage_inventory,*promotions,*credit_lines,+item_total,+original_item_total,+discount_total,+total";

export type Line = { id: string; variantId: string; productId: string; handle: string; name: string; option: string; image: string | null; qty: number; price: number; mrp: number; /** The design, for a ring made in the ring builder */ ring?: string; /** A gift card to send, and who it is for */ card?: boolean };
/** A ring from the ring builder opens there again. Its picture is drawn from the design. */
export const lineHref = (l: { handle: string; ring?: string; card?: boolean }) => (l.card ? "/gift-cards" : l.ring ? `/build?ring=${encodeURIComponent(l.ring)}` : `/products/${l.handle}`);
export const lineImage = (i: any): string | null => (!i.variant_id && (i.metadata?.gift_card || i.metadata?.gift) ? "gift:" : i.metadata?.ring ? `ring:${i.metadata.ring}` : i.variant?.metadata?.image ?? i.thumbnail);
export type Cart = { id: string; lines: Line[]; count: number; items: number; mrp: number; discount: number; total: number; code: string; done: boolean; /** Gift wrap and note */ gift: Gift | null; /** Worth of the gift cards being bought */ cards: number; /** Only gift cards: nothing to deliver */ digital: boolean; /** A gift card used to pay */ credit: { left: number; last: string } | null };
export type Gift = { wrap: boolean; from: string; message: string; price: number };
/** What a gift card pays. It cannot buy another gift card. */
export const creditOf = (c: Cart, shipping = 0) => (c.credit ? Math.max(0, Math.min(c.credit.left, cents(c.total - c.cards + shipping))) : 0);
export const dueOf = (c: Cart, shipping = 0) => cents(c.total + shipping - creditOf(c, shipping));
const cents = (n: number) => Math.round(n * 100) / 100;
export class CartError extends Error { constructor(m: string, public status: number) { super(m); } }

export async function call(path: string, init?: { method?: string; body?: unknown }) {
  const r = await fetch(URL_ + path, {
    method: init?.method ?? (init?.body ? "POST" : "GET"),
    headers: { "x-publishable-api-key": KEY, ...(init?.body ? { "content-type": "application/json" } : {}) },
    body: init?.body ? JSON.stringify(init.body) : undefined,
  });
  const j = await r.json().catch(() => ({}));
  if (!r.ok) throw new CartError(j.message || "Request failed", r.status);
  return j;
}
function toCart(c: any): Cart {
  const g = (c.items ?? []).find((i: any) => i.metadata?.gift && !i.variant_id), credit = (c.credit_lines ?? []).find((l: any) => l?.reference === "gift-card");
  const lines: Line[] = (c.items ?? []).filter((i: any) => i.variant_id || !i.metadata?.gift).sort((a: any, b: any) => (a.created_at < b.created_at ? -1 : a.created_at > b.created_at ? 1 : a.id < b.id ? -1 : 1)).map((i: any) => ({
    id: i.id, variantId: i.variant_id, productId: i.product_id, handle: i.product_handle, name: i.product_title,
    option: i.variant_title && i.variant_title !== "Default" ? i.variant_title : "", image: lineImage(i), qty: i.quantity, price: i.unit_price, ring: i.metadata?.ring, card: !i.variant_id && !!i.metadata?.gift_card,
    mrp: Math.max(Number(i.variant?.metadata?.mrp) || 0, i.unit_price),
  }));
  const items = lines.reduce((s, l) => s + l.price * l.qty, 0), wrap = g ? Number(g.unit_price) : 0;
  return { id: c.id, lines, count: lines.reduce((s, l) => s + l.qty, 0), items, mrp: lines.reduce((s, l) => s + l.mrp * l.qty, 0),
    discount: cents(items + wrap - (c.item_total ?? items + wrap)), total: c.item_total ?? items + wrap,
    gift: g ? { ...g.metadata.gift, price: wrap } : null, cards: lines.filter((l) => l.card).reduce((s, l) => s + l.price * l.qty, 0), digital: lines.length > 0 && lines.every((l) => l.card), credit: credit ? { left: Number(credit.metadata?.left ?? credit.amount), last: String(credit.metadata?.last ?? "") } : null, code: c.promotions?.[0]?.code ?? "", done: !!c.completed_at };
}
export const getCart = async (id: string) => toCart((await call(`/store/carts/${id}?${FIELDS}`)).cart);
export async function createCart() {
  const { regions } = await call("/store/regions?fields=id,currency_code");
  const region = regions.find((r: any) => r.currency_code === "inr") ?? regions[0];
  return (await call("/store/carts", { body: { region_id: region.id } })).cart.id as string;
}
export const addLine = async (id: string, variant_id: string, quantity: number) => toCart((await call(`/store/carts/${id}/line-items?${FIELDS}`, { body: { variant_id, quantity } })).cart);
export const addRing = async (cart_id: string, ring: string) => { await call("/store/ring", { body: { cart_id, ring } }); return getCart(cart_id); };
export const setLine = async (id: string, line: string, quantity: number) => toCart((await call(`/store/carts/${id}/line-items/${line}?${FIELDS}`, { body: { quantity } })).cart);
export const removeLine = async (id: string, line: string) => { await call(`/store/carts/${id}/line-items/${line}`, { method: "DELETE" }); const c = await getCart(id);
  // Gift wrap goes when nothing is left to wrap.
  if (!c.gift || c.lines.some((l) => !l.card)) return c;
  await call("/store/gift", { body: { cart_id: id, wrap: false, from: "", message: "" } }); return getCart(id); };
export const setCode = async (id: string, code: string, on: boolean) => { await call(`/store/carts/${id}/promotions`, { method: on ? "POST" : "DELETE", body: { promo_codes: [code] } }); return getCart(id); };
