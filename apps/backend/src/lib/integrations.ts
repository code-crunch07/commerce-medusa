import { createCipheriv, createDecipheriv, createHash, randomBytes } from "crypto";

/* Every service the shop can connect from the admin. Keys are typed there, stored encrypted, and read again on each use, so no restart is needed. */
export type FieldDef = { key: string; label: string; secret?: boolean; hint?: string; optional?: boolean; pattern?: RegExp; wrong?: string; options?: string[]; fallback?: string; env?: string };
export type Def = { key: string; name: string; group: "Payments and orders" | "Customers" | "Messages" | "Login" | "Marketing" | "AI" | "Jewellery"; about: string; help: { label: string; url: string } | null; steps: string[]; fields: FieldDef[]; test?: boolean; /** On from the start, until someone switches it off. */ on?: boolean };
const NUMBER = /^\d{1,7}(\.\d{1,2})?$/;
const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;

export const DEFS: Def[] = [
  { key: "razorpay", name: "Razorpay", group: "Payments and orders", test: true, about: "Take UPI, card and net banking payments at checkout.", help: { label: "Open Razorpay API keys", url: "https://dashboard.razorpay.com/app/website-app-settings/api-keys" },
    steps: ["Create an API key in Razorpay and paste both parts here. Start with a test key.", "In Razorpay, add a webhook to the address below for order.paid and payment.captured, and paste its secret here."],
    fields: [
      { key: "key_id", label: "Key ID", pattern: /^rzp_(test|live)_[A-Za-z0-9]+$/, wrong: "The Key ID starts with rzp_test_ or rzp_live_.", env: "RAZORPAY_KEY_ID" }, { key: "key_secret", label: "Key secret", secret: true, env: "RAZORPAY_KEY_SECRET" },
      { key: "webhook_secret", label: "Webhook secret", secret: true, optional: true, hint: "Without it, an order can be missed when a customer closes the page right after paying.", env: "RAZORPAY_WEBHOOK_SECRET" }] },
  { key: "shiprocket", name: "Shiprocket", group: "Payments and orders", test: true, about: "Check real delivery areas and dates when a customer types a pincode.", help: { label: "Open Shiprocket API settings", url: "https://app.shiprocket.in/seller/settings/additional-settings/api-users" },
    steps: ["Create an API user in Shiprocket. Use that user's email and password here, not your main login."],
    fields: [{ key: "email", label: "API user email", pattern: EMAIL, wrong: "Enter a valid email address." }, { key: "password", label: "API user password", secret: true }, { key: "pickup", label: "Pickup pincode", pattern: /^[1-9]\d{5}$/, wrong: "Enter a 6-digit pincode.", fallback: "400099" },
      { key: "weight", label: "Usual parcel weight in kg", pattern: /^\d{1,2}(\.\d{1,2})?$/, wrong: "Enter a weight such as 0.5.", fallback: "0.5" }] },
  { key: "invoice", name: "GST invoices", group: "Payments and orders", about: "Lets customers download a PDF tax invoice for paid orders.", help: null,
    steps: ["Enter your business details exactly as they are on your GST certificate.", "Ask your accountant to check the first invoice before you rely on it."],
    fields: [{ key: "legal_name", label: "Legal business name" }, { key: "gstin", label: "Your GSTIN", pattern: /^\d{2}[A-Z]{5}\d{4}[A-Z][A-Z\d]Z[A-Z\d]$/, wrong: "Enter a valid 15-character GSTIN." }, { key: "address", label: "Registered address" },
      { key: "hsn", label: "Default HSN code", pattern: /^\d{4}(\d{2}){0,2}$/, wrong: "An HSN code has 4, 6 or 8 digits.", hint: "Used for products without their own HS code." },
      { key: "prefix", label: "Invoice number prefix", pattern: /^[A-Z0-9]{1,4}$/, wrong: "Use up to 4 capital letters or numbers.", fallback: "ETZ" }] },
  { key: "brevo", name: "Brevo email", group: "Messages", test: true, about: "Sends order, shipping, password and reminder emails.", help: { label: "Open Brevo API keys", url: "https://app.brevo.com/settings/keys/api" },
    steps: ["Create an API key in Brevo and paste it here.", "The sender address must be verified in Brevo first."],
    fields: [{ key: "api_key", label: "API key", secret: true, env: "BREVO_API_KEY" }, { key: "from", label: "Sender email", pattern: EMAIL, wrong: "Enter a valid email address.", env: "EMAIL_FROM" }, { key: "from_name", label: "Sender name (empty: your shop name)", optional: true, env: "EMAIL_FROM_NAME" },
      { key: "reply_to", label: "Replies go to", optional: true, pattern: EMAIL, wrong: "Enter a valid email address.", hint: "Leave empty to use the sender email.", env: "EMAIL_REPLY_TO" },
      { key: "alerts_to", label: "Send shop alerts to", optional: true, pattern: EMAIL, wrong: "Enter a valid email address.", hint: "New quotes, messages and return requests.", env: "QUOTES_TO" },
      { key: "list_id", label: "Newsletter list ID", optional: true, pattern: /^\d+$/, wrong: "The list ID is a number.", hint: "Confirmed newsletter sign-ups are added to this Brevo list." }] },
  { key: "reminders", name: "Cart reminders", group: "Messages", about: "One email to customers who typed their email at checkout and did not finish. Needs Brevo.", help: null, steps: [],
    fields: [{ key: "hours", label: "Send after", options: ["1", "4", "12", "24"], fallback: "4", hint: "Hours since the cart was last changed." }] },
  { key: "review_request", name: "Review request email", group: "Messages", on: true, about: "One email after delivery that asks the customer to review what they bought. Needs Brevo.", help: null, steps: ["Customers can review straight from the email, without an account. You still approve each review.", "Nobody is asked twice about an order, or more than once in 30 days. Orders with a return request are skipped."],
    fields: [{ key: "days", label: "Send this many days after delivery", pattern: /^([1-9]|[1-5]\d|60)$/, wrong: "Enter a whole number from 1 to 60.", fallback: "5" }] },
  { key: "price_drop", name: "Price drop email", group: "Messages", on: true, about: "Tells customers when a product on their wishlist gets cheaper. Needs Brevo.", help: null, steps: ["Only customers with an account have a saved wishlist, so only they get this email.", "Each customer gets at most one email a day, listing every product that got cheaper."],
    fields: [{ key: "drop", label: "Smallest drop to email about, in percent", pattern: /^([1-9]|[1-4]\d|50)$/, wrong: "Enter 1 to 50 percent.", fallback: "5" }] },
  { key: "low_stock", name: "Low stock email", group: "Messages", on: true, about: "One email each morning with what is sold out or running low. Needs Brevo.", help: null, steps: ["It goes to the address for shop alerts in your Brevo settings. No email is sent on days when nothing is low.", "Only products with counted stock are checked. Set their numbers under Inventory."],
    fields: [{ key: "level", label: "Running low means this many or fewer", pattern: /^[1-9]\d{0,3}$/, wrong: "Enter a whole number from 1 to 9999.", fallback: "5", hint: "Also used for the orange labels on Products and Inventory." }] },
  { key: "points", name: "Reward points", group: "Customers", about: "Customers with an account earn points on orders and use them as a discount. 1 point is worth ₹1.", help: null, steps: ["Points are added 7 days after delivery, once the return time is over. Delivery charges earn nothing.", "Orders placed before you first save this do not count.", "Switching it off stops earning and using. Customers keep their points."],
    fields: [{ key: "rate", label: "Points for every ₹100 spent", pattern: /^([1-9]|[1-4]\d|50)$/, wrong: "Enter 1 to 50 points.", fallback: "2" }, { key: "min", label: "Fewest points to use at once", pattern: /^[1-9]\d{0,3}$/, wrong: "Enter a whole number from 1 to 9999.", fallback: "50" },
      { key: "share", label: "Most of an order paid with points, in percent", pattern: /^([1-9]|[1-8]\d|90)$/, wrong: "Enter 1 to 90 percent.", fallback: "20" }] },
  { key: "visits", name: "Visits and video calls", group: "Customers", about: "Customers book a store visit or a video call from the website, at a time when you are open.", help: null, steps: ["Times follow your opening hours under Menus, Contact and offer.", "For a video call, you call the customer on WhatsApp at the booked time.", "Bookings appear under Visits in the menu. With Brevo connected, the customer also gets a confirmation and a reminder by email."],
    fields: [{ key: "kinds", label: "Customers can book", options: ["Store visit and video call", "Store visit only", "Video call only"], fallback: "Store visit and video call" }, { key: "minutes", label: "Length of one visit, in minutes", options: ["15", "30", "45", "60"], fallback: "30" },
      { key: "each", label: "Bookings at the same time", pattern: /^[1-9]$/, wrong: "Enter 1 to 9 bookings at the same time.", fallback: "1", hint: "How many customers your team can look after together." }, { key: "notice", label: "Shortest notice, in hours", pattern: /^\d{1,2}$/, wrong: "Enter the shortest notice as a whole number of hours.", fallback: "2" },
      { key: "days", label: "How many days ahead", pattern: /^([1-9]|[1-5]\d|60)$/, wrong: "Enter 1 to 60 days ahead.", fallback: "30" }, { key: "closed", label: "Closed on these dates", optional: true, pattern: /^\d{4}-\d{2}-\d{2}(\s*,\s*\d{4}-\d{2}-\d{2})*$/, wrong: "Write closed dates like 2027-01-26, with commas between them.", hint: "For example 2027-01-26, 2027-03-22." }] },
  { key: "gift_wrap", name: "Gift wrap and note", group: "Customers", about: "Customers can add a personal note to an order, and have it gift wrapped.", help: null, steps: ["The note is always free. It is printed on the packing slip and shown on the order.", "Gift wrap is added once per order, whatever is in it."],
    fields: [{ key: "price", label: "Gift wrap price, in rupees", pattern: /^\d{1,5}$/, wrong: "Enter the gift wrap price as a whole number, or 0 for free.", fallback: "99", hint: "Includes GST. Enter 0 for free gift wrap." }] },
  { key: "gift_cards", name: "Gift cards", group: "Customers", about: "Customers buy a gift card by email. Whoever gets it uses the code to pay in your shop.", help: null, steps: ["A gift card counts as payment, so GST is charged on the products bought with it and not on the card itself. Check this with your accountant.", "The code is made when the payment has arrived. The buyer sees it on the order page, and with Brevo connected it is emailed too.", "Switching this off stops new sales. Cards already sold can still be used."],
    fields: [{ key: "amounts", label: "Amounts to choose from, in rupees", pattern: /^\s*\d{2,6}(\s*,\s*\d{2,6}){0,5}\s*$/, wrong: "Write up to six amounts with commas between them, for example 1000, 2500, 5000.", fallback: "1000, 2500, 5000, 10000" }, { key: "min", label: "Smallest own amount, in rupees", pattern: /^[1-9]\d{1,5}$/, wrong: "Enter the smallest amount as a whole number from 10.", fallback: "500" },
      { key: "max", label: "Largest own amount, in rupees", pattern: /^[1-9]\d{1,5}$/, wrong: "Enter the largest amount as a whole number.", fallback: "50000" }, { key: "months", label: "Valid for", options: ["12", "24", "36"], fallback: "12", hint: "Months from the day the card is made." }] },
  { key: "google", name: "Google login", group: "Login", about: "Adds a Continue with Google button to the login page.", help: { label: "Open Google credentials", url: "https://console.cloud.google.com/apis/credentials" },
    steps: ["Create an OAuth client of the type Web application.", "Add the address below under Authorised redirect URIs."],
    fields: [{ key: "client_id", label: "Client ID", pattern: /^[\w-]+\.apps\.googleusercontent\.com$/, wrong: "The Client ID ends with .apps.googleusercontent.com." }, { key: "client_secret", label: "Client secret", secret: true }] },
  { key: "msg91", name: "Mobile code login (MSG91)", group: "Login", about: "Lets customers log in with a 6-digit code sent by SMS.", help: { label: "Open MSG91", url: "https://control.msg91.com/" },
    steps: ["Get your sender and OTP template approved on MSG91. Indian rules require a DLT-registered template.", "The template must contain the OTP. Each SMS is charged by MSG91."],
    fields: [{ key: "auth_key", label: "Auth key", secret: true }, { key: "template_id", label: "OTP template ID", pattern: /^[A-Za-z0-9]+$/, wrong: "Copy the template ID from MSG91." }] },
  { key: "claude", name: "Claude AI", group: "AI", test: true, about: "Writes product pages from photos, and answers customers in the shopping helper.", help: { label: "Open Claude API keys", url: "https://platform.claude.com/keys/api-keys" },
    steps: ["Make a Claude Console account. It is separate from a claude.ai login and has its own billing.", "Add credit under Billing, create an API key and paste it here.", "Each product you write uses a little credit. The photos are sent to Claude when you press the button."],
    fields: [{ key: "api_key", label: "API key", secret: true, pattern: /^sk-ant-[\w-]{10,}$/, wrong: "The API key starts with sk-ant-." }] },
  { key: "assistant", name: "Shopping helper", group: "AI", about: "Takes the place of the support chat. Helps customers choose, fills their cart after a yes and prepares the checkout. The customer always pays by themselves.", help: null,
    steps: ["Connect Claude AI first. Each answer uses credit from your Claude account.", "It only shows your own products, prices and offer code. Phone numbers and emails typed in the chat are removed before they reach Claude. The delivery form is never sent to Claude.", "When the limit is reached, customers see the simple support chat until the next month. One day can use at most a fifth of the limit, and the helper is back the next day.", "Read the chats under Shopping helper in the menu. They are deleted after 60 days."],
    fields: [{ key: "hello", label: "First message", fallback: "What are you looking for?", pattern: /^.{3,120}$/, wrong: "Keep the first message between 3 and 120 characters." }, { key: "languages", label: "Languages", options: ["English, Hindi and Hinglish", "English only"], fallback: "English, Hindi and Hinglish" },
      { key: "model", label: "AI model", options: ["Balanced (Claude Sonnet)", "Lowest cost (Claude Haiku)", "Most careful (Claude Opus)"], fallback: "Balanced (Claude Sonnet)", hint: "A better model costs more for each answer." },
      { key: "limit", label: "Monthly spending limit, in US dollars", pattern: /^[1-9]\d{0,3}$/, wrong: "Enter the monthly limit as a whole number from 1 to 9999.", fallback: "10", hint: "Claude bills in US dollars. You can also set a limit in the Claude Console." }] },
  { key: "whatsapp", name: "WhatsApp helper", group: "AI", test: true, about: "The shopping helper answers on your WhatsApp number. It shows products, fills the cart after a yes and sends a link to pay.", help: { label: "Open Meta for Developers", url: "https://developers.facebook.com/apps" },
    steps: ["Switch on the Shopping helper first. Both share its languages, AI model and spending limit.", "Use a phone number that is not used in a WhatsApp app now, or ask Meta to connect it alongside the app. In Meta, make an app with WhatsApp and add the number.", "Copy the details below from Meta. The access token must come from a system user, with the whatsapp_business_messaging and whatsapp_business_management permissions, or it stops working after a day.", "Save here. Then in Meta, under WhatsApp, Configuration, paste the webhook address and verify token shown here, and subscribe to messages.",
      "Meta also needs a payment method. The first 1,000 replies a month are free, and Meta charges a small amount for each one after that.", "When a customer asks for a person, the helper stops and you reply from Shopping helper in the menu."],
    fields: [{ key: "phone_id", label: "Phone number ID", pattern: /^\d{8,20}$/, wrong: "The Phone number ID is a long number. It is not the phone number itself." }, { key: "account_id", label: "WhatsApp Business Account ID", pattern: /^\d{8,20}$/, wrong: "The WhatsApp Business Account ID is a long number." },
      { key: "token", label: "Access token", secret: true, pattern: /^[A-Za-z0-9]{40,}$/, wrong: "Copy the whole access token from Meta." }, { key: "app_secret", label: "App secret", secret: true, pattern: /^[a-f0-9]{32}$/, wrong: "The app secret has 32 letters and numbers. It is under App settings, Basic.", hint: "Proves that messages really come from WhatsApp." }] },
  { key: "noindex", name: "Hide from search engines", group: "Marketing", on: true, about: "Keeps Google and other search engines from showing the website. Switch it off when the shop is ready for customers.", help: null,
    steps: ["While it is on, every page asks search engines not to list it, and robots.txt blocks them.", "Switching it off lets search engines in within about a minute. Pages then take days or weeks to appear on Google."], fields: [] },
  { key: "merchant", name: "Google Merchant Center", group: "Marketing", about: "A product feed for free listings and Shopping ads on Google. Updated every hour.", help: { label: "Open Merchant Center", url: "https://merchants.google.com/" },
    steps: ["Switch this on and save.", "In Merchant Center, add a product source by file link and paste your website address followed by /google-feed.xml, for example https://etzin.in/google-feed.xml.", "Set your delivery charges and return policy in Merchant Center too."],
    fields: [{ key: "brand", label: "Brand name for products without one (empty: your shop name)", optional: true }] },
  { key: "ga4", name: "Google Analytics", group: "Marketing", about: "Shows visits, product views and sales. Loads only after a visitor accepts.", help: { label: "Open Google Analytics", url: "https://analytics.google.com/" }, steps: [],
    fields: [{ key: "id", label: "Measurement ID", pattern: /^G-[A-Z0-9]{4,20}$/, wrong: "The Measurement ID starts with G-." }] },
  { key: "ga4", name: "Google Analytics 4", group: "Marketing", about: "Counts visitors and sales, and where they came from. Loads only after a visitor accepts cookies.", help: { label: "Open Google Analytics", url: "https://analytics.google.com/" },
    steps: ["In Google Analytics, open Admin, then Data streams, and choose your website.", "Copy the Measurement ID. It starts with G-.", "Product views, add to cart, checkout and purchases are sent as shop events."],
    fields: [{ key: "id", label: "Measurement ID", pattern: /^G-[A-Z0-9]{6,14}$/, wrong: "The Measurement ID starts with G-, for example G-AB12CD34EF." }] },
  { key: "clarity", name: "Microsoft Clarity", group: "Marketing", about: "Free recordings and heatmaps of how visitors use the website. Typed details are hidden. Loads only after a visitor accepts cookies.", help: { label: "Open Microsoft Clarity", url: "https://clarity.microsoft.com/" },
    steps: ["In Clarity, open your project, then Settings, then Overview.", "Copy the Project ID, a short code of letters and numbers.", "Order, account and email link pages are never recorded."],
    fields: [{ key: "id", label: "Project ID", pattern: /^[a-z0-9]{8,14}$/, wrong: "The Project ID is a short code of small letters and numbers, for example ab12cd34ef." }] },
  { key: "meta", name: "Meta Pixel", group: "Marketing", about: "Measures Facebook and Instagram ads. Loads only after a visitor accepts.", help: { label: "Open Meta Events Manager", url: "https://business.facebook.com/events_manager2" }, steps: [],
    fields: [{ key: "id", label: "Pixel ID", pattern: /^\d{10,20}$/, wrong: "The Pixel ID is a long number." }] },
  { key: "ring", name: "Ring builder", group: "Jewellery", about: "Customers design their own ring, turn it around in 3D and order it at a price worked out from your rates.", help: null,
    steps: ["The rates below are examples. Put in your own before you switch this on.", "Prices include 3% GST. A new rate changes new rings at once. Rings already in a cart keep their price.", "It shows in shops that sell jewellery and use the Jewellery design."],
    fields: [{ key: "gold_18", label: "18K gold, rupees per gram", pattern: NUMBER, wrong: "18K gold, rupees per gram: type a number, without commas or the rupee sign.", fallback: "10500", hint: "Saving a rate on the Gold rate page changes this and 14K too." },
      { key: "gold_14", label: "14K gold, rupees per gram", pattern: NUMBER, wrong: "14K gold, rupees per gram: type a number, without commas or the rupee sign.", fallback: "8200" },
      { key: "diamond", label: "1 carat natural diamond, in rupees", pattern: NUMBER, wrong: "1 carat natural diamond, in rupees: type a number, without commas or the rupee sign.", fallback: "235000", hint: "An oval in E,F VS. Other shapes, qualities and weights are worked out from this." },
      { key: "lab", label: "Lab grown diamond, percent of the natural price", pattern: NUMBER, wrong: "Lab grown diamond, percent of the natural price: type a number, without commas or the rupee sign.", fallback: "16" },
      { key: "small", label: "Small diamonds, rupees per carat", pattern: NUMBER, wrong: "Small diamonds, rupees per carat: type a number, without commas or the rupee sign.", fallback: "90000" },
      { key: "making", label: "Making charge for every ring, in rupees", pattern: NUMBER, wrong: "Making charge for every ring, in rupees: type a number, without commas or the rupee sign.", fallback: "6500" },
      { key: "making_percent", label: "Making charge, percent of the gold value", pattern: NUMBER, wrong: "Making charge, percent of the gold value: type a number, without commas or the rupee sign.", fallback: "16" },
      { key: "setting", label: "Setting small diamonds, rupees per carat", pattern: NUMBER, wrong: "Setting small diamonds, rupees per carat: type a number, without commas or the rupee sign.", fallback: "9000" },
      { key: "days", label: "Days to make a ring", optional: true, pattern: /^\d{1,3}$/, wrong: "Days to make a ring: type a whole number.", hint: "Shown to customers. Leave it empty to show nothing." }] },
];
export const defOf = (key: string) => DEFS.find((d) => d.key === key);

const secretKey = () => { const k = process.env.INTEGRATIONS_KEY; if (!k || k.length < 32) throw new Error("INTEGRATIONS_KEY is missing from .env, so keys cannot be saved."); return createHash("sha256").update(k).digest(); };
export function lock(v: string) { const iv = randomBytes(12), c = createCipheriv("aes-256-gcm", secretKey(), iv), d = Buffer.concat([c.update(v, "utf8"), c.final()]); return ["v1", iv, c.getAuthTag(), d].map((x) => (typeof x === "string" ? x : x.toString("base64"))).join("."); }
export function unlock(v: string) { const [, iv, tag, d] = v.split("."), c = createDecipheriv("aes-256-gcm", secretKey(), Buffer.from(iv, "base64")); c.setAuthTag(Buffer.from(tag, "base64")); return Buffer.concat([c.update(Buffer.from(d, "base64")), c.final()]).toString("utf8"); }

export type Values = Record<string, string>;
type Saved = { key: string; enabled: boolean; settings: unknown; secrets: unknown };
type Source = () => Promise<Saved[]>;
/* Providers for payments, email and login live in closed containers, so they reach the saved settings through this one shared place. */
const g = globalThis as unknown as { __etzinIntegrations?: { source?: Source; at: number; rows?: Saved[] } };
const state = (g.__etzinIntegrations ??= { at: 0 });
export const setSource = (s: Source) => { state.source = s; state.rows = undefined; };
export const forget = () => { state.rows = undefined; };
async function rows(): Promise<Saved[]> {
  // Read again after 15 seconds, so a second server also picks up a change.
  if (state.rows && Date.now() - state.at < 15_000) return state.rows;
  if (!state.source) return [];
  state.rows = await state.source(); state.at = Date.now();
  return state.rows;
}
/** All values of one service, whether or not it is switched on. Falls back to .env when nothing was saved. */
export async function valuesOf(key: string): Promise<{ saved: boolean; enabled: boolean; values: Values }> {
  const d = defOf(key)!, r = (await rows()).find((x) => x.key === key), values: Values = {};
  for (const f of d.fields) {
    const raw = r ? ((f.secret ? r.secrets : r.settings) as Values | null)?.[f.key] : f.env ? process.env[f.env] : undefined;
    const v = raw && r && f.secret ? unlock(raw) : raw;
    if (v || f.fallback) values[f.key] = v || f.fallback!;
  }
  const full = d.fields.every((f) => f.optional || values[f.key]);
  return { saved: !!r, enabled: full && (r ? r.enabled : d.on || d.fields.some((f) => f.env && process.env[f.env]) && d.fields.filter((f) => f.env && !f.optional && !f.fallback).every((f) => process.env[f.env!])), values };
}
/** The settings of a service that is switched on and complete, or null. */
export async function integration(key: string): Promise<Values | null> { const x = await valuesOf(key); return x.enabled ? x.values : null; }
/** Stand-in servers are only for automated tests. */
export const base = (env: string, url: string) => (process.env.NODE_ENV !== "production" && process.env[env]) || url;
