import { model } from "@medusajs/framework/utils";

/** One section of the homepage, below the slider. What `settings` holds depends on the type: see src/lib/homepage.ts. */
const HomeSection = model.define("home_section", {
  id: model.id({ prefix: "sec" }).primaryKey(),
  position: model.number().default(0),
  visible: model.boolean().default(true),
  type: model.text(),
  title: model.text().default(""),
  text: model.text().default(""),
  settings: model.json(),
});
export default HomeSection;
