import { model } from "@medusajs/framework/utils";

/** A list of products someone wants a price for. Items are copied, so later catalogue changes do not alter the request. */
const QuoteRequest = model.define("quote_request", {
  id: model.id({ prefix: "quote" }).primaryKey(),
  number: model.autoincrement(),
  status: model.enum(["new", "replied", "ordered", "closed"]).default("new"),
  name: model.text().searchable(),
  company: model.text().searchable(),
  email: model.text().searchable(),
  phone: model.text().searchable(),
  pincode: model.text(),
  gstin: model.text().nullable(),
  message: model.text().nullable(),
  items: model.json(),
  /** Only seen in the admin. */
  note: model.text().nullable(),
});
export default QuoteRequest;
