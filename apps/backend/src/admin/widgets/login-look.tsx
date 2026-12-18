import { defineWidgetConfig } from "@medusajs/admin-sdk"
import { ChatBubbleLeftRight, DocumentText, ShoppingCart, Tag } from "@medusajs/icons"
import { useEffect } from "react"
import { createPortal } from "react-dom"
import { useBrand } from "../lib/brand"
import { LoginScene } from "../lib/login-scene"
import "./login-look.css"

const AREAS = [
  { Icon: ShoppingCart, title: "Orders", text: "Pack, ship and track" },
  { Icon: Tag, title: "Products", text: "Prices, photos and stock" },
  { Icon: DocumentText, title: "Quotes", text: "Business requests" },
  { Icon: ChatBubbleLeftRight, title: "Messages", text: "From the contact page" },
]

/** Gives Medusa's login page the Etzin look. The login form itself stays Medusa's own. */
const LoginLook = () => {
  const { logo } = useBrand()
  useEffect(() => { try { sessionStorage.setItem("etzin_just_in", "1") } catch { /* private mode */ } }, [])
  return <>
    {logo ? <img className="etz-logo" src={logo} alt="Etzin" /> : <span className="etz-logo" />}
    {createPortal(
      <aside className="etz-side" aria-label="Etzin store admin">
        {logo && <img className="etz-side-logo" src={logo} alt="" />}
        <LoginScene />
        <div>
          <h2>Run your Etzin store</h2>
          <ul>{AREAS.map(({ Icon, title, text }) => <li key={title}><Icon /><span><b>{title}</b>{text}</span></li>)}</ul>
        </div>
      </aside>,
      document.body
    )}
  </>
}

export const config = defineWidgetConfig({ zone: "login.before" })
export default LoginLook
