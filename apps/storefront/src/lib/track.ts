/* Shop events for Google Analytics and Meta Pixel. Nothing is sent unless the visitor has accepted and the service is connected. */
type Item = { id: string; name: string; price: number; qty?: number };
declare global { interface Window { gtag?: (...a: unknown[]) => void; fbq?: (...a: unknown[]) => void; clarity?: (...a: unknown[]) => void } }
const META: Record<string, string> = { view_item: "ViewContent", add_to_cart: "AddToCart", begin_checkout: "InitiateCheckout", purchase: "Purchase" };
export function track(event: "view_item" | "add_to_cart" | "begin_checkout" | "purchase", items: Item[], more: { value?: number; id?: string } = {}) {
  if (typeof window === "undefined" || (!window.gtag && !window.fbq)) return;
  const value = more.value ?? items.reduce((s, i) => s + i.price * (i.qty ?? 1), 0);
  window.gtag?.("event", event, { currency: "INR", value, ...(more.id ? { transaction_id: more.id } : {}), items: items.map((i) => ({ item_id: i.id, item_name: i.name, price: i.price, quantity: i.qty ?? 1 })) });
  window.fbq?.("track", META[event], { currency: "INR", value, content_type: "product", content_ids: items.map((i) => i.id) }, more.id ? { eventID: more.id } : undefined);
}
