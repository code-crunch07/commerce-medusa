import { shopName } from "./brand"
const safe = (s: unknown) => String(s ?? "").replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`)
/** Prints a page to put in the box. It has no prices, because many orders are gifts. Returns false when the browser blocked the window. */
export function printSlip(o: any): boolean {
  const w = window.open("", "_blank", "width=800,height=900"), a = o.shipping_address ?? {}
  if (!w) return false
  const lines = [[a.first_name, a.last_name].filter(Boolean).join(" "), a.company, a.address_1, a.address_2, a.metadata?.landmark, [a.city, a.postal_code].filter(Boolean).join(" "), a.province, a.phone && `Mobile: ${a.phone}`].filter(Boolean)
  const gift = (o.items ?? []).find((i: any) => i.metadata?.gift && !i.variant_id)?.metadata.gift
  const rows = (o.items ?? []).filter((i: any) => i.variant_id || (!i.metadata?.gift && !i.metadata?.gift_card)).map((i: any) => `<tr><td class="b"></td><td>${safe(i.product_title)}${i.variant_title && i.variant_title !== "Default" ? `<small>${safe(i.variant_title)}</small>` : ""}${i.variant_sku ? `<small>SKU: ${safe(i.variant_sku)}</small>` : ""}</td><td class="q">${safe(i.quantity)}</td></tr>`).join("")
  w.document.write(`<!doctype html><html lang="en"><head><meta charset="utf-8"><title>Packing slip, order ${safe(o.display_id)}</title><style>body{font:15px/1.5 Arial,sans-serif;color:#111;margin:40px}h1{font-size:24px;margin:0}h2{font-size:15px;margin:28px 0 6px}table{width:100%;border-collapse:collapse;margin-top:28px}th,td{text-align:left;padding:10px 8px;border-bottom:1px solid #bbb;vertical-align:top}.q{text-align:right;width:80px;font-weight:700}.b{width:28px}.b::before{content:"";display:block;width:14px;height:14px;border:1.5px solid #111;margin-top:3px}small{display:block;color:#555;font-size:13px}address{font-style:normal;font-size:18px}</style></head><body><h1>${safe(shopName())} packing slip</h1><p>Order ${safe(o.display_id)}, ${new Date(o.created_at).toLocaleDateString("en-IN", { day: "numeric", month: "long", year: "numeric" })}</p><h2>Deliver to</h2><address>${lines.map(safe).join("<br>")}</address><table><thead><tr><th></th><th>Item</th><th class="q">Quantity</th></tr></thead><tbody>${rows}</tbody></table>${gift ? `<h2>${gift.wrap ? "Gift wrap this order" : "Gift note"}</h2>${gift.message ? `<p style="border:1px solid #111;padding:20px;font-size:18px;white-space:pre-line;break-inside:avoid;overflow-wrap:anywhere">${safe(gift.message)}${gift.from ? `\n\n${safe(gift.from)}` : ""}</p>` : ""}` : ""}</body></html>`)
  w.document.close(); w.focus(); w.print()
  return true
}
