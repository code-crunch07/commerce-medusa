import { defineRouteConfig } from "@medusajs/admin-sdk"
import { Phone } from "@medusajs/icons"
import { MenuList } from "../../lib/menu-list"

const StoreDetailsPage = () => <MenuList title="Contact and offer" about="Details used across your website." keys={["shop", "contact", "offer"]} />

export const config = defineRouteConfig({ label: "Contact and offer", icon: Phone, rank: 10 })
export default StoreDetailsPage
