import { model } from "@medusajs/framework/utils";

/** A review by someone who bought the product. Shown only after the shop approves it. */
export const Review = model.define("product_review", {
  id: model.id({ prefix: "rev" }).primaryKey(),
  status: model.enum(["pending", "approved", "rejected"]).default("pending"),
  product_id: model.text().index(), product_title: model.text().searchable(), customer_id: model.text(), order_id: model.text(),
  name: model.text().searchable(), rating: model.number(), title: model.text().nullable(), body: model.text().searchable(), photos: model.json().nullable(), reply: model.text().nullable(),
}).indexes([{ on: ["product_id", "customer_id"], unique: true, where: "deleted_at IS NULL" }]);
/** Someone waiting for a sold-out option. */
export const StockAlert = model.define("stock_alert", {
  id: model.id({ prefix: "salt" }).primaryKey(),
  email: model.text().searchable(), variant_id: model.text(), product_title: model.text().searchable(), option: model.text().default(""), handle: model.text(), sent_at: model.dateTime().nullable(),
}).indexes([{ on: ["variant_id", "email"], unique: true, where: "sent_at IS NULL AND deleted_at IS NULL" }]);
export const Subscriber = model.define("newsletter_subscriber", {
  id: model.id({ prefix: "sub" }).primaryKey(),
  email: model.text().searchable().unique(), status: model.enum(["pending", "confirmed", "unsubscribed"]).default("pending"), confirmed_at: model.dateTime().nullable(),
});
/** One row per reminded cart, so nobody is reminded twice. An address with `stopped` never gets another. */
export const CartReminder = model.define("cart_reminder", {
  id: model.id({ prefix: "crem" }).primaryKey(),
  cart_id: model.text().unique(), email: model.text().index(), stopped: model.boolean().default(false),
});
export const ReturnRequest = model.define("return_request", {
  id: model.id({ prefix: "rreq" }).primaryKey(),
  status: model.enum(["new", "approved", "declined", "done"]).default("new"),
  order_id: model.text().unique(), order_number: model.text().searchable(), customer_id: model.text(), email: model.text().searchable(), name: model.text().searchable(),
  kind: model.enum(["refund", "replace"]), reason: model.text(), note: model.text().nullable(), items: model.json(), reply: model.text().nullable(),
});
/** GST numbers must run without gaps, so each order gets its number once and keeps it. */
export const Invoice = model.define("gst_invoice", {
  id: model.id({ prefix: "ginv" }).primaryKey(),
  order_id: model.text().unique(), year: model.text(), seq: model.number(), number: model.text().unique(), issued_at: model.dateTime(), seller: model.json(),
}).indexes([{ on: ["year", "seq"], unique: true }]);
/** One row per order that was asked for a review, so nobody is asked twice. An address with `stopped` is never asked again. */
export const ReviewRequest = model.define("review_request", {
  id: model.id({ prefix: "rvrq" }).primaryKey(),
  order_id: model.text().unique(), email: model.text().index(), stopped: model.boolean().default(false),
});
/**
 * Reward points in and out, one row each. The balance is the sum of all rows that are `done`.
 * Points chosen at checkout are `held` until the order is placed. `key` makes sure that nothing is counted twice.
 */
export const PointsEntry = model.define("points_entry", {
  id: model.id({ prefix: "pts" }).primaryKey(),
  customer_id: model.text().index(), kind: model.enum(["earn", "use", "back", "gift"]), state: model.enum(["held", "done", "released"]).default("done"), points: model.number(),
  key: model.text().unique(), code: model.text().index().nullable(), promotion_id: model.text().nullable(), order_id: model.text().index().nullable(), order_number: model.text().nullable(), note: model.text().nullable(), by: model.text().nullable(),
});
/** The last price seen for each wishlisted product, so a drop can be noticed. */
export const ProductPrice = model.define("product_price", {
  id: model.id({ prefix: "pprc" }).primaryKey(),
  product_id: model.text().unique(), price: model.number(),
});
/** One row per price drop email about one product, so the same drop is never sent twice. */
export const PriceAlert = model.define("price_alert", {
  id: model.id({ prefix: "pral" }).primaryKey(),
  key: model.text().unique(), customer_id: model.text().index(), product_id: model.text(), price: model.number(),
});
/** A blog post, written in the admin. It shows on the website once `published_at` is set and has passed. */
export const BlogPost = model.define("blog_post", {
  id: model.id({ prefix: "post" }).primaryKey(),
  handle: model.text().unique(), title: model.text(), summary: model.text().default(""), cover: model.text().nullable(), body: model.text().default(""),
  author: model.text().nullable(), published_at: model.dateTime().nullable(),
});
/** The longer description with pictures for one product, shown under Overview on its page. */
export const ProductStory = model.define("product_story", {
  id: model.id({ prefix: "pstr" }).primaryKey(),
  product_id: model.text().unique(), body: model.text().default(""),
});
/** A booked store visit or video call. `seat` is the time and place in the queue, so the database refuses a time that is already full. It is empty once cancelled. */
export const Visit = model.define("shop_visit", {
  id: model.id({ prefix: "vis" }).primaryKey(),
  status: model.enum(["booked", "done", "missed", "cancelled"]).default("booked"), kind: model.enum(["store", "video"]), starts_at: model.dateTime().index(), minutes: model.number(), seat: model.text().unique().nullable(),
  name: model.text().searchable(), phone: model.text().searchable(), email: model.text().searchable().nullable(), product_title: model.text().nullable(), product_handle: model.text().nullable(), note: model.text().nullable(),
  seen: model.boolean().default(false), reminded: model.boolean().default(false), cancelled_by: model.text().nullable(),
});
/** A gift card. What is left on it is the sum of its rows that are `done`. `key` makes sure that one bought card is made only once. */
export const GiftCard = model.define("shop_gift_card", {
  id: model.id({ prefix: "gcrd" }).primaryKey(),
  code: model.text().searchable().unique(), key: model.text().unique(), amount: model.bigNumber(), blocked: model.boolean().default(false), test: model.boolean().default(false), expires_at: model.dateTime().nullable(),
  to_name: model.text().searchable().default(""), to_email: model.text().searchable().nullable(), from_name: model.text().default(""), message: model.text().default(""), send_on: model.dateTime().nullable(), sent_at: model.dateTime().nullable(),
  order_id: model.text().index().nullable(), order_number: model.text().searchable().nullable(), by: model.text().nullable(),
});
/** Money on and off a gift card, one row each. Money chosen at checkout is `held` until the order is placed. */
export const GiftCardEntry = model.define("shop_gift_card_entry", {
  id: model.id({ prefix: "gcen" }).primaryKey(),
  card_id: model.text().index(), kind: model.enum(["issue", "use", "back", "change"]), state: model.enum(["held", "done", "released"]).default("done"), amount: model.bigNumber(),
  key: model.text().unique(), cart_id: model.text().index().nullable(), order_id: model.text().index().nullable(), order_number: model.text().nullable(), note: model.text().nullable(), by: model.text().nullable(),
});
/** One chat with the shopping helper. `cost` is in millionths of a US dollar. `added` is the last product put in the cart from the chat. */
export const ShopChat = model.define("shop_chat", {
  id: model.id({ prefix: "chat" }).primaryKey(),
  first: model.text().searchable(), messages: model.json(), turns: model.number().default(0), cost: model.number().default(0), cart_id: model.text().nullable(), added: model.text().searchable().nullable(),
  /** Only for WhatsApp: who it is (a one-way code), where to reply (locked), messages already handled, their last message, and since when a person from the shop has the chat. */
  visitor: model.text().nullable(), contact: model.text().nullable(), seen: model.json().nullable(), heard_at: model.dateTime().nullable(), person: model.dateTime().nullable(),
}).indexes([{ on: ["created_at"] }, { on: ["visitor"] }]);
