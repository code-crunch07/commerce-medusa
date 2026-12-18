import { useEffect, useState } from "react"
import fallback from "../assets/etzin-logo.png"

export type Brand = { logo: string | null; favicon: string | null }
let known: Promise<Brand> | null = null
/** The logo and browser icon from Logo and icon, read once per page load. */
export const loadBrand = (fresh = false) => { if (fresh || !known) known = fetch("/brand").then((r) => r.json()).catch(() => ({ logo: null, favicon: null })); return known! }
/** The logo to show: the uploaded one, or the built-in Etzin logo. Also puts the uploaded icon on the browser tab. */
export function useBrand() {
  const [b, setB] = useState<Brand | null>(null)
  useEffect(() => { loadBrand().then((x) => { setB(x); if (x.favicon) setIcon(x.favicon) }) }, [])
  return { logo: b ? b.logo ?? fallback : null }
}
export function setIcon(url: string) {
  document.querySelectorAll<HTMLLinkElement>("link[rel~='icon']").forEach((l) => l.remove())
  const l = document.createElement("link"); l.rel = "icon"; l.href = url; document.head.appendChild(l)
}
