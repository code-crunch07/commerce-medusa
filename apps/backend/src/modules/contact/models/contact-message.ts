import { model } from "@medusajs/framework/utils";

/** A message from the contact page. */
const ContactMessage = model.define("contact_message", {
  id: model.id({ prefix: "msg" }).primaryKey(),
  status: model.enum(["open", "done"]).default("open"),
  name: model.text().searchable(),
  email: model.text().searchable(),
  topic: model.text(),
  order_number: model.text().searchable().nullable(),
  message: model.text().searchable(),
});
export default ContactMessage;
