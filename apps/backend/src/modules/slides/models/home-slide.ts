import { model } from "@medusajs/framework/utils";

/** One slide of the homepage slider. Dates are Indian calendar days, both included. */
const HomeSlide = model.define("home_slide", {
  id: model.id({ prefix: "slide" }).primaryKey(),
  position: model.number().default(0),
  visible: model.boolean().default(true),
  /** product: price and link come from the product. image: own photo and link. deals: photos of the biggest savings. */
  kind: model.enum(["product", "image", "deals"]),
  label: model.text(),
  title: model.text(),
  text: model.text().default(""),
  points: model.json(),
  tone: model.enum(["grey", "cream"]).default("grey"),
  product_id: model.text().nullable(),
  image_url: model.text().nullable(),
  link: model.text().nullable(),
  button: model.text(),
  starts_on: model.text().nullable(),
  ends_on: model.text().nullable(),
});
export default HomeSlide;
