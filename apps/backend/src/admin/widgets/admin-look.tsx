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
const badge = (path: string, n?: number) => (n ? `aside nav a[href*="/app${path}"]::after { content: "${n > 99 ? "99+" : n}"; }` : "")

/** Sits in the top bar of every page: the link to the website, the numbers in the menu, and Home as the first page. */
const AdminLook = () => {
  const { logo } = useBrand()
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
    <style>{(logo ? `aside:has(a[href$="/app/home"]) .sticky.top-0 button { background-image: url("${logo}"); }` : "") + badge("/quotes", data?.quotes) + badge("/messages", data?.messages) + badge("/reviews", data?.reviews) + badge("/returns", data?.returns)}</style>
    {data && <Button size="small" variant="transparent" asChild><a href={data.store_url} target="_blank" rel="noopener noreferrer"><span className="max-sm:sr-only">View website</span><ArrowUpRightOnBox /></a></Button>}
  </>
}

export const config = defineWidgetConfig({ zone: "topbar" })
export default AdminLook
