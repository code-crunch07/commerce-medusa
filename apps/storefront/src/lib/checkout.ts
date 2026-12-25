/* Turning a cart into a paid order, through Medusa's store API. */
import { call, CartError, lineImage, type Gift } from "./cart-api";

/* eslint-disable @typescript-eslint/no-explicit-any */
export type Details = { tel: string; email: string; name: string; a1: string; a2: string; lm: string; pin: string; city: string; state: string; gs: boolean; gst: string; biz: string };
export const EMPTY: Details = { tel: "", email: "", name: "", a1: "", a2: "", lm: "", pin: "", city: "", state: "", gs: false, gst: "", biz: "" };
/** What is typed at checkout or in the shopping helper. Kept while the customer moves between pages, never written to the device. `pay` is when the customer pressed the helper's payment button: the payment then opens once, within 20 seconds. */
export const desk = { draft: EMPTY, pay: 0 };
/** What each field must look like, shared by checkout and the account pages. */
export const RULES: Record<string, [RegExp, string]> = {
  tel: [/^[6-9]\d{9}$/, "Enter a 10-digit mobile number."], email: [/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/, "Enter a valid email address."], pin: [/^[1-9]\d{5}$/, "Enter a 6-digit pincode."],
  gst: [/^\d{2}[A-Z]{5}\d{4}[A-Z][A-Z\d]Z[A-Z\d]$/, "Enter a valid 15-character GSTIN."], password: [/^.{8,200}$/, "Use at least 8 characters."],
};
/** Tidies a value while it is being typed. */
export const clean = (k: string, v: string) => {
  if (k === "tel") { const x = v.replace(/\D/g, ""); return (x.length > 10 ? x.replace(/^(91|0)/, "") : x).slice(0, 10); }
  if (k === "pin") return v.replace(/\D/g, "").slice(0, 6);
  return k === "gst" ? v.toUpperCase().replace(/\s/g, "").slice(0, 15) : v;
};
export type Shipping = { id: string; name: string; amount: number };
export type Session = { provider: string; amount: number; data: { id?: string; key?: string; amount?: number; currency?: string } };
export const SYSTEM = "pp_system_default";

export async function getShipping(cart: string): Promise<Shipping | null> {
  const { shipping_options: l } = await call(`/store/shipping-options?cart_id=${cart}`);
  const o = [...l].sort((a: any, b: any) => a.amount - b.amount)[0];
  return o ? { id: o.id, name: o.name, amount: o.amount } : null;
}
export async function getProvider(): Promise<string> {
  const { regions } = await call("/store/regions?fields=id,currency_code");
  const region = regions.find((r: any) => r.currency_code === "inr") ?? regions[0];
  const { payment_providers: l } = await call(`/store/payment-providers?region_id=${region.id}`);
  return l.find((p: any) => p.id !== SYSTEM)?.id ?? l[0]?.id ?? "";
}
export function toMedusa(d: Pick<Details, "name" | "tel" | "a1" | "a2" | "lm" | "pin" | "city" | "state">, def?: boolean) {
  const [first, ...rest] = d.name.trim().split(/\s+/);
  return {
    first_name: first, last_name: rest.join(" "), address_1: d.a1.trim(), address_2: d.a2.trim(), city: d.city.trim(), province: d.state, postal_code: d.pin, country_code: "in", phone: "+91" + d.tel,
    metadata: { landmark: d.lm.trim() || null }, ...(def === undefined ? {} : { is_default_shipping: def }),
  };
}
/** Saves the details, sets delivery and returns a payment ready to be made. */
export async function prepare(cart: string, d: Details, option: string, provider: string, settle: boolean): Promise<{ total: number; session: Session | null }> {
  const address = toMedusa(d);
  await call(`/store/carts/${cart}`, { body: {
    email: d.email.trim(), shipping_address: address, billing_address: { ...address, company: d.gs ? d.biz.trim() : "", metadata: { gstin: d.gs ? d.gst : null } }, metadata: { gstin: d.gs ? d.gst : null, business_name: d.gs ? d.biz.trim() : null },
  } });
  if (option) await call(`/store/carts/${cart}/shipping-methods`, { body: { option_id: option } });
  // With the final total known, the gift card pays its exact part, and that money is kept for this order.
  if (settle) await call("/store/gift-card", { body: { cart_id: cart, action: "pay" } });
  const { cart: c } = await call(`/store/carts/${cart}?fields=+total,*payment_collection,*payment_collection.payment_sessions`);
  if (c.total <= 0) return { total: 0, session: null };
  const pc = c.payment_collection ?? (await call("/store/payment-collections", { body: { cart_id: cart } })).payment_collection;
  // The same payment is used again after a failed try, so a late UPI approval still counts for this order.
  const find = (p: any) => p.payment_sessions?.find((s: any) => s.provider_id === provider && s.status === "pending" && s.amount === c.total);
  const s = find(pc) ?? find((await call(`/store/payment-collections/${pc.id}/payment-sessions`, { body: { provider_id: provider } })).payment_collection);
  if (!s) throw new Error("No payment session");
  return { total: c.total, session: { provider, amount: s.amount, data: s.data } };
}
/** The order id, or null when the cart is not paid yet. Safe to call again: a finished cart returns its order. */
export async function complete(cart: string): Promise<string | null> {
  try {
    const r = await call(`/store/carts/${cart}/complete`, { method: "POST" });
    return r.type === "order" ? r.order.id : null;
  } catch (e) {
    if (e instanceof CartError && /not authorized|payment/i.test(e.message)) return null;
    throw e;
  }
}
export type Order = { id: string; number: number; email: string; date: string; test: boolean; paid: boolean; discount: number; shipping: number; total: number; /** Paid with a gift card */ card: number; gift: Gift | null; /** Only gift cards, sent by email */ digital: boolean; cards: boolean; code: string; address: string[]; phone: string; first: string; gstin: string; business: string; status: Status; lines: { id: string; variantId: string; handle: string; ring?: string; card?: boolean; name: string; option: string; image: string | null; qty: number; total: number }[] };
/** Where an order has got to: 0 placed, 1 packed, 2 shipped, 3 delivered */
export type Status = { stage: number; canceled: boolean; dates: (string | null)[]; tracking: { number: string; url: string }[] };
export const STAGES = ["Order placed", "Packed", "Shipped", "Delivered"];
export function toStatus(o: any): Status {
  const f = (o.fulfillments ?? []).filter((x: any) => !x.canceled_at), s = String(o.fulfillment_status ?? "");
  const last = (k: string) => f.map((x: any) => x[k]).filter(Boolean).sort().at(-1) ?? null;
  return {
    stage: s === "delivered" ? 3 : s === "shipped" || s === "partially_delivered" ? 2 : s === "fulfilled" || s === "partially_shipped" ? 1 : 0, canceled: o.status === "canceled",
    dates: [o.created_at, last("packed_at"), last("shipped_at"), last("delivered_at")], tracking: f.flatMap((x: any) => x.labels ?? []).filter((l: any) => l.tracking_number).map((l: any) => ({ number: l.tracking_number, url: /^https?:\/\//.test(l.tracking_url ?? "") ? l.tracking_url : "" })),
  };
}
export const ORDER_FIELDS = "fields=+display_id,+status,+email,+created_at,+total,+item_total,+shipping_total,+discount_total,+payment_status,+fulfillment_status,*items,+items.variant.metadata,*credit_lines,*shipping_address,*billing_address,*payment_collections.payments,*fulfillments";
export const getOrder = async (id: string) => toOrder((await call(`/store/orders/${encodeURIComponent(id)}?${ORDER_FIELDS}`)).order);
export function toOrder(o: any): Order {
  const a = o.shipping_address ?? {}, payments = (o.payment_collections ?? []).flatMap((p: any) => p.payments ?? []);
  const g = o.items.find((i: any) => i.metadata?.gift && !i.variant_id), wrap = g ? Number(g.unit_price) : 0, card = Math.round((o.credit_lines ?? []).filter((l: any) => l?.reference === "gift-card").reduce((s: number, l: any) => s + Number(l.amount), 0) * 100) / 100;
  const lines = o.items.filter((i: any) => i.variant_id || !i.metadata?.gift).map((i: any) => ({ card: !i.variant_id && !!i.metadata?.gift_card, id: i.id, variantId: i.variant_id, handle: i.product_handle, name: i.product_title, option: i.variant_title && i.variant_title !== "Default" ? i.variant_title : "", image: lineImage(i), ring: i.metadata?.ring, qty: i.quantity, total: i.unit_price * i.quantity }));
  const digital = lines.length > 0 && lines.every((l: any) => l.card), items = lines.reduce((s: number, l: any) => s + l.total, 0);
  return {
    id: o.id, number: o.display_id, email: o.email, date: o.created_at, test: payments.some((p: any) => p.provider_id === SYSTEM), paid: o.payment_status === "captured" || (card > 0 && o.total <= 0), card, gift: g ? { ...g.metadata.gift, price: wrap } : null, digital, cards: lines.some((l: any) => l.card),
    discount: Math.round((items + wrap + o.shipping_total - o.total - card) * 100) / 100, shipping: o.shipping_total, total: o.total, code: o.items.flatMap((i: any) => i.adjustments ?? [])[0]?.code ?? "",
    address: [[a.first_name, a.last_name].filter(Boolean).join(" "), a.address_1, a.address_2, a.metadata?.landmark, [a.city, a.postal_code].filter(Boolean).join(" "), a.province].filter(Boolean),
    phone: a.phone ?? "", first: a.first_name ?? "", gstin: o.billing_address?.metadata?.gstin ?? "", business: o.billing_address?.company ?? "", status: digital && o.status === "completed" ? { ...toStatus(o), stage: 3 } : toStatus(o), lines,
  };
}

/** A payment in progress, remembered so that a reload never asks a customer to pay twice. */
const KEY = "etzin_paying";
export type Paying = { cart: string; paid?: string };
export const paying = {
  get: (): Paying | null => { try { return JSON.parse(localStorage.getItem(KEY) || "null"); } catch { return null; } },
  set: (p: Paying | null) => { try { if (p) localStorage.setItem(KEY, JSON.stringify(p)); else localStorage.removeItem(KEY); } catch { /* private mode */ } },
};

type Rz = { open(): void };
declare global { interface Window { Razorpay?: new (o: Record<string, unknown>) => Rz } }
const load = () => new Promise<void>((ok, no) => {
  if (window.Razorpay) return ok();
  const s = document.createElement("script"); s.src = "https://checkout.razorpay.com/v1/checkout.js"; s.onload = () => ok(); s.onerror = () => { s.remove(); no(new Error("Razorpay did not load")); };
  document.head.append(s);
});
/** Opens Razorpay's own window. Returns the payment id, or null if the customer closed it. */
export async function payWithRazorpay(shop: string, s: Session, d: Details): Promise<string | null> {
  await load();
  return new Promise((done) => new window.Razorpay!({
    key: s.data.key, order_id: s.data.id, amount: s.data.amount, currency: s.data.currency, name: shop, prefill: { name: d.name.trim(), email: d.email.trim(), contact: "+91" + d.tel }, theme: { color: "#0B2674" },
    handler: (r: { razorpay_payment_id: string }) => done(r.razorpay_payment_id), modal: { ondismiss: () => done(null), confirm_close: true },
  }).open());
}

export const STATES = "Andaman and Nicobar Islands,Andhra Pradesh,Arunachal Pradesh,Assam,Bihar,Chandigarh,Chhattisgarh,Dadra and Nagar Haveli and Daman and Diu,Delhi,Goa,Gujarat,Haryana,Himachal Pradesh,Jammu and Kashmir,Jharkhand,Karnataka,Kerala,Ladakh,Lakshadweep,Madhya Pradesh,Maharashtra,Manipur,Meghalaya,Mizoram,Nagaland,Odisha,Puducherry,Punjab,Rajasthan,Sikkim,Tamil Nadu,Telangana,Tripura,Uttar Pradesh,Uttarakhand,West Bengal".split(",");
/** State for a pincode; prefixes shared by two states are left out on purpose. */
export const pinState = (v: string): string => {const a=+v.slice(0,2),b=+v.slice(0,3),R=(x:number,y:number)=>a>=x&&a<=y;if(!/^[1-9]\d{5}$/.test(v)||a==24||a==81||a==82||b==396||b==605||b==682)return'';return ({403:'Goa',160:'Chandigarh',194:'Ladakh',737:'Sikkim',744:'Andaman and Nicobar Islands',795:'Manipur',796:'Mizoram',799:'Tripura',793:'Meghalaya',794:'Meghalaya',797:'Nagaland',798:'Nagaland',790:'Arunachal Pradesh',791:'Arunachal Pradesh',792:'Arunachal Pradesh'} as Record<number, string>)[b]||(a==11?'Delhi':R(12,13)?'Haryana':R(14,15)?'Punjab':a==17?'Himachal Pradesh':R(18,19)?'Jammu and Kashmir':R(20,28)&&a!=26?'Uttar Pradesh':R(30,34)?'Rajasthan':R(36,39)?'Gujarat':R(40,44)?'Maharashtra':R(45,48)?'Madhya Pradesh':a==49?'Chhattisgarh':a==50?'Telangana':R(51,53)?'Andhra Pradesh':R(56,59)?'Karnataka':R(60,64)?'Tamil Nadu':R(67,69)?'Kerala':R(70,74)?'West Bengal':R(75,77)?'Odisha':a==78?'Assam':a==83?'Jharkhand':a==80||R(84,85)?'Bihar':'')};

/** Town and state for a pincode, or null. Asks the shop, which keeps answers for a day. */
const places = new Map<string, Promise<{ city: string; state: string } | null>>();
export const placeOf = (pin: string) => { if (!/^[1-9]\d{5}$/.test(pin)) return Promise.resolve(null); if (!places.has(pin)) places.set(pin, call(`/store/pincode?pin=${pin}`).then((r: { place: { city: string; state: string } | null }) => r.place && { city: titleCase(r.place.city), state: STATES.find((s) => s.toLowerCase() === r.place!.state.toLowerCase()) ?? "" }, () => null)); return places.get(pin)!; };
const titleCase = (s: string) => s.toLowerCase().replace(/(^|[\s(-])\p{L}/gu, (m) => m.toUpperCase());
