import { model } from "@medusajs/framework/utils";

/** One menu of the website. What `settings` holds depends on the key: see src/lib/menus.ts. */
const SiteMenu = model.define("site_menu", {
  id: model.id({ prefix: "menu" }).primaryKey(),
  key: model.text().unique(),
  settings: model.json(),
});
export default SiteMenu;
