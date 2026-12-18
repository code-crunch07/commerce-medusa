import { defineRouteConfig } from "@medusajs/admin-sdk"
import { ListBullet } from "@medusajs/icons"
import { MenuList } from "../../lib/menu-list"

const MenusPage = () => <MenuList title="Menus" about="The links around your website." keys={["top", "categories", "main", "phone", "footer"]} />

export const config = defineRouteConfig({ label: "Menus", icon: ListBullet, rank: 9 })
export default MenusPage
