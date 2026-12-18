import { model } from "@medusajs/framework/utils";

/** One connected service. `secrets` holds encrypted values only. */
const Integration = model.define("integration", {
  id: model.id({ prefix: "intg" }).primaryKey(),
  key: model.text().unique(),
  enabled: model.boolean().default(false),
  settings: model.json().nullable(),
  secrets: model.json().nullable(),
  updated_by: model.text().nullable(),
});
export default Integration;
