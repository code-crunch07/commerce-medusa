import { defineWidgetConfig } from "@medusajs/admin-sdk"
import { ArrowUpRightOnBox } from "@medusajs/icons"
import { Button } from "@medusajs/ui"
import { useEffect } from "react"
import { useLocation, useNavigate } from "react-router-dom"
import { useBrand } from "../lib/brand"
import { useCounts } from "../lib/overview"
import "./admin-look.css"

const JUST_IN = "etzin_just_in"
/** True until the first page settles, when the admin was opened at /app itself. */
let opened = /\/app\/?$/.test((performance.getEntriesByType("navigation")[0]?.name ?? "").split(/[?#]/)[0])
/** The page before this one, to tell a click on Settings from a click on Shop name. */
let last = ""
/** The groups in the side menu, found by their first link. */
const GROUPS = [{ name: "Customer requests", first: 'a[href*="/app/quotes"]' }, { name: "Website", first: 'a[href$="/app/homepage"]' }]
const SHUT = "etzin_menu_shut"
const shut = (): string[] => { try { return JSON.parse(localStorage.getItem(SHUT) ?? "[]") } catch { return [] } }
/** Puts a heading that opens and closes each group above it. The menu is redrawn by Medusa, so this runs again whenever it changes. */
function headings() {
  const closed = shut()
  for (const g of GROUPS) {
    const box = document.querySelector(`aside nav .gap-y-1 > div:has(> div > ${g.first})`)
    if (!box) continue
    let b = box.querySelector<HTMLButtonElement>(":scope > .etz-grp")
    if (!b) {
      b = document.createElement("button"); b.type = "button"; b.className = "etz-grp"
      b.innerHTML = `<span>${g.name}</span><svg viewBox="0 0 15 15" fill="none" aria-hidden="true"><path d="M3.5 5.5 7.5 9.5 11.5 5.5" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round"/></svg>`
      b.addEventListener("click", () => { const now = shut(), off = now.includes(g.name); try { localStorage.setItem(SHUT, JSON.stringify(off ? now.filter((x) => x !== g.name) : [...now, g.name])) } catch { /* private mode */ } headings() })
      box.prepend(b)
    }
    // Each link is its own item: the group runs from this one up to where the next group starts.
    const starts = GROUPS.map((x) => document.querySelector(`aside nav .gap-y-1 > div:has(> div > ${x.first})`)), members: Element[] = []
    for (let el = box.nextElementSibling; el && !starts.includes(el); el = el.nextElementSibling) members.push(el)
    const here = [box, ...members].some((el) => el.querySelector(`a[href$="${location.pathname.replace(/\/$/, "")}"]`))
    const off = closed.includes(g.name) && !here
    box.classList.toggle("etz-shut", off); members.forEach((el) => el.classList.toggle("etz-hide", off)); b.setAttribute("aria-expanded", String(!off))
  }
}
const badge = (path: string, n?: number) => (n ? `aside nav a[href*="/app${path}"]::after { content: "${n > 99 ? "99+" : n}"; }` : "")

/** Sits in the top bar of every page: the link to the website, the numbers in the menu, and Home as the first page. */
const AdminLook = () => {
  const { logo, name, type, ready } = useBrand()
  useEffect(() => {
    headings()
    const nav = document.querySelector("aside") ?? document.body, watch = new MutationObserver(() => { watch.disconnect(); headings(); watch.observe(nav, { childList: true, subtree: true }) })
    watch.observe(nav, { childList: true, subtree: true })
    return () => watch.disconnect()
  }, [])
  const { data } = useCounts(), { pathname } = useLocation(), navigate = useNavigate()
  useEffect(() => {
    // Medusa opens Orders after login and at /app. Open Home instead, but leave every other link alone.
    const from = last
    last = pathname
    if (from === "/settings" && pathname === "/settings/store") { navigate("/settings/overview", { replace: true }); return }
    if (pathname === "/") return
    let justIn = opened
    try { justIn = justIn || !!sessionStorage.getItem(JUST_IN); sessionStorage.removeItem(JUST_IN) } catch { /* private mode */ }
    opened = false
    if (justIn && pathname === "/orders") navigate("/home", { replace: true })
  }, [pathname, navigate])
  return <>
    <style>{(logo ? `aside:has(a[href$="/app/home"]) .sticky.top-0 button { background-image: url("${logo}"); }` : ready ? `aside:has(a[href$="/app/home"]) .sticky.top-0 button { background-image: none; position: relative; } aside:has(a[href$="/app/home"]) .sticky.top-0 button::before { content: ${JSON.stringify(name).replace(/</g, "\\3c ")}; position: absolute; left: 10px; right: 32px; font-weight: 600; font-size: 15px; line-height: 32px; text-align: left; color: #16181d; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }` : "") + (type === "jewellery" ? "" : 'aside nav .gap-y-1 > div:has(> div > a[href$="/app/gold-rate"]) { display: none; } ') + badge("/quotes", data?.quotes) + badge("/messages", data?.messages) + badge("/reviews", data?.reviews) + badge("/returns", data?.returns) + badge("/visits", data?.visits)}</style>
    {data && <Button size="small" variant="transparent" asChild><a href={data.store_url} target="_blank" rel="noopener noreferrer"><span className="max-sm:sr-only">View website</span><ArrowUpRightOnBox /></a></Button>}
  </>
}

export const config = defineWidgetConfig({ zone: "topbar" })
export default AdminLook
