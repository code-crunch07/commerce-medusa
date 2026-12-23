import { useEffect, useState } from "react"
import fallback from "../assets/etzin-logo.png"

export type Brand = { name?: string; type?: string; logo: string | null; favicon: string | null; admin?: { navy: string | null; gold: string | null } }
let known: Promise<Brand> | null = null, shop = "Etzin"
/** The shop's name, for messages to customers. Known once the top bar has loaded. */
export const shopName = () => shop
/** The logo and browser icon from Logo and icon, read once per page load. */
export const loadBrand = (fresh = false) => { if (fresh || !known) known = fetch("/brand", { cache: "no-store" }).then((r) => r.json()).then((b: Brand) => { shop = b.name || shop; return b }).catch(() => ({ logo: null, favicon: null })); return known! }
/** The logo to show: the uploaded one, or the built-in Etzin logo. Another shop without a logo shows its name. Also puts the uploaded icon on the browser tab. */
export function useBrand() {
  const [b, setB] = useState<Brand | null>(null)
  useEffect(() => { loadBrand().then((x) => { setB(x); if (x.favicon) setIcon(x.favicon); adminColours(x.admin?.navy ?? null, x.admin?.gold ?? null) }) }, [])
  const name = b?.name ?? "Etzin", builtIn = name === "Etzin" ? fallback : null
  return { logo: b ? b.logo ?? builtIn : null, name, type: b?.type, ready: !!b }
}
/** Puts the admin colours chosen under Colours on this page. Empty means the built-in navy and gold. */
export function adminColours(navy: string | null, gold: string | null) {
  const r = document.documentElement.style
  if (navy) { r.setProperty("--th-navy", navy); r.setProperty("--th-navy-dark", `color-mix(in srgb, ${navy} 65%, #000)`) } else { r.removeProperty("--th-navy"); r.removeProperty("--th-navy-dark") }
  if (gold) r.setProperty("--th-gold", gold); else r.removeProperty("--th-gold")
}
export function setIcon(url: string) {
  document.querySelectorAll<HTMLLinkElement>("link[rel~='icon']").forEach((l) => l.remove())
  const l = document.createElement("link"); l.rel = "icon"; l.href = url; document.head.appendChild(l)
}
