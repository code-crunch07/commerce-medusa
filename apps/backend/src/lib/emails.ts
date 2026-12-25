/* The wording and look of every email. Tables and inline styles, because mail apps ignore most CSS. */
export type Email = { subject: string; html: string; text: string };
export type OrderEmail = {
  id: string; number: number; first: string; test: boolean; paid: boolean; items: { name: string; option: string; qty: number; total: number }[];
  discount: number; code: string; card: number; shipping: number; total: number; address: string[]; phone: string; gstin: string; business: string;
};
export type ShippedEmail = { number: number; first: string; items: { name: string; option: string; qty: number }[]; partial: boolean; parcels: { number: string; url: string }[]; address: string[] };

const NAVY = "#0B2674", GOLD = "#D3A148", LINE = "#DEDFE3", MUTED = "#565B66", FONT = "font-family:Archivo,Arial,Helvetica,sans-serif;";
/** Filled in with the shop's own details by sendEmail. */
export const PHONE = "{{shop_phone}}", WHATSAPP = "{{shop_whatsapp}}", NAME = "{{shop_name}}";
export const storeUrl = () => (process.env.STORE_URL || "http://localhost:8000").replace(/\/+$/, "");
const esc = (v: unknown) => String(v ?? "").replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`);
const rs = (n: number) => "₹" + n.toLocaleString("en-IN", { minimumFractionDigits: n % 1 ? 2 : 0, maximumFractionDigits: 2 });

const p = (html: string, style = "") => `<p style="margin:0 0 16px;${FONT}font-size:16px;line-height:25px;color:#16181D;${style}">${html}</p>`;
const h2 = (t: string) => `<h2 style="margin:28px 0 10px;${FONT}font-size:18px;line-height:24px;color:${NAVY};">${esc(t)}</h2>`;
const button = (label: string, url: string) => `<table role="presentation" cellpadding="0" cellspacing="0" border="0" style="margin:8px 0 24px;"><tr><td bgcolor="${NAVY}"><a href="${esc(url)}" style="display:inline-block;padding:14px 26px;${FONT}font-size:16px;font-weight:bold;color:#ffffff;text-decoration:none;">${esc(label)}</a></td></tr></table>`;
const row = (a: string, b: string, style = "") => `<tr><td style="padding:7px 12px 7px 0;${FONT}font-size:15px;line-height:22px;${style}">${a}</td><td align="right" valign="top" style="padding:7px 0;${FONT}font-size:15px;line-height:22px;white-space:nowrap;${style}">${b}</td></tr>`;
const table = (rows: string) => `<table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" style="border-top:1px solid ${LINE};border-bottom:1px solid ${LINE};">${rows}</table>`;
const item = (i: { name: string; option: string; qty: number }) => `${esc(i.name)}<br><span style="color:${MUTED};font-size:14px;">${i.option ? esc(i.option) + ", " : ""}Qty ${i.qty}</span>`;
const itemText = (i: { name: string; option: string; qty: number }) => `${i.qty} x ${i.name}${i.option ? ` (${i.option})` : ""}`;

function layout(title: string, preview: string, body: string, why: string) {
  return `<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><meta name="color-scheme" content="light"><title>${esc(title)}</title></head>
<body style="margin:0;padding:0;background:#EDEEF0;"><div style="display:none;max-height:0;overflow:hidden;">${esc(preview)}</div>
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" bgcolor="#EDEEF0"><tr><td align="center" style="padding:24px 12px;">
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" style="max-width:600px;">
<tr><td bgcolor="${NAVY}" style="padding:20px 28px;border-bottom:4px solid ${GOLD};"><a href="${esc(storeUrl())}" style="${FONT}font-size:26px;line-height:30px;font-weight:bold;color:#ffffff;text-decoration:none;">${NAME}</a></td></tr>
<tr><td bgcolor="#ffffff" style="padding:32px 28px;"><h1 style="margin:0 0 14px;${FONT}font-size:26px;line-height:32px;color:${NAVY};">${esc(title)}</h1>${body}</td></tr>
<tr><td style="padding:20px 28px;${FONT}font-size:14px;line-height:21px;color:${MUTED};">Questions? <a href="${WHATSAPP}" style="color:${NAVY};">Message us on WhatsApp</a> or call ${PHONE}.<br>${esc(why)}</td></tr>
</table></td></tr></table></body></html>`;
}
const foot = (why: string) => `\n\nQuestions? WhatsApp: ${WHATSAPP} or call ${PHONE}.\n${why}`;
const hi = (first: string) => (first ? `Hi ${first},` : "Hi,");

export function orderEmail(o: OrderEmail): Email {
  const url = `${storeUrl()}/order/${encodeURIComponent(o.id)}`, why = `You received this email because you placed an order at ${NAME}.`;
  const status = o.test ? "This is a test order. No payment was taken." : o.paid ? "We have received your payment and your order is placed." : "Your order is placed.";
  const total = o.test ? "Total (not charged)" : "Total", gst = o.gstin ? `GST invoice: ${[o.business, o.gstin].filter(Boolean).join(", ")}` : "";
  const sums: [string, string][] = [...(o.discount > 0 ? [[o.code.startsWith("PTS-") ? "Reward points" : `Coupon ${o.code}`.trim(), "−" + rs(o.discount)] as [string, string]] : []), ["Shipping", o.shipping ? rs(o.shipping) : "Free"], ...(o.card > 0 ? [["Paid by gift card", "−" + rs(o.card)] as [string, string]] : [])];
  const body = p(esc(hi(o.first))) + p(`${esc(status)} We will check and pack it, and email you when it ships.`) + p(`Order number: <b>${o.number}</b>`) + button("View your order", url)
    + h2("Your order") + table(o.items.map((i) => row(item(i), rs(i.total))).join("") + sums.map(([a, b]) => row(esc(a), b, `color:${MUTED};`)).join("") + row(total, rs(o.total), "font-weight:bold;"))
    + h2("Delivering to") + p(o.address.map(esc).join("<br>") + (o.phone ? `<br>${esc(o.phone)}` : ""), "font-size:15px;line-height:23px;") + (gst ? p(esc(gst), `font-size:15px;color:${MUTED};`) : "");
  const text = [hi(o.first), "", `${status} We will check and pack it, and email you when it ships.`, "", `Order number: ${o.number}`, `View your order: ${url}`, "", ...o.items.map((i) => `${itemText(i)}: ${rs(i.total)}`), ...sums.map(([a, b]) => `${a}: ${b}`), `${total}: ${rs(o.total)}`, "", "Delivering to:", ...o.address, o.phone, ...(gst ? ["", gst] : [])].join("\n") + foot(why);
  return { subject: `${o.test ? "Test order" : `Your ${NAME} order`} ${o.number} is placed`, html: layout("Thank you for your order", `Order ${o.number}, ${rs(o.total)}`, body, why), text };
}

export function shippedEmail(o: ShippedEmail): Email {
  const url = `${storeUrl()}/track?order=${o.number}`, why = `You received this email because you placed an order at ${NAME}.`;
  const lead = o.partial ? `Part of your order ${o.number} is on its way.` : `Your order ${o.number} is on its way.`;
  const body = p(esc(hi(o.first))) + p(esc(lead)) + (o.parcels.length ? p(o.parcels.map((x) => `Courier number: <b>${esc(x.number)}</b>${x.url ? ` <a href="${esc(x.url)}" style="color:${NAVY};">Track with the courier</a>` : ""}`).join("<br>")) : "") + button("Track your order", url)
    + p("To track it, enter the email or mobile number you ordered with.", `font-size:14px;line-height:21px;color:${MUTED};`)
    + h2("In this parcel") + table(o.items.map((i) => row(item(i), "")).join("")) + h2("Delivering to") + p(o.address.map(esc).join("<br>"), "font-size:15px;line-height:23px;");
  const text = [hi(o.first), "", lead, "", ...o.parcels.map((x) => `Courier number: ${x.number}${x.url ? ` (${x.url})` : ""}`), `Track your order: ${url}`, "", "In this parcel:", ...o.items.map(itemText), "", "Delivering to:", ...o.address].join("\n") + foot(why);
  return { subject: o.partial ? `Part of your ${NAME} order ${o.number} has shipped` : `Your ${NAME} order ${o.number} has shipped`, html: layout(o.partial ? "Part of your order has shipped" : "Your order has shipped", lead, body, why), text };
}

export function resetEmail(token: string): Email {
  // After the # so that the token is never sent to a server or written to its logs.
  const url = `${storeUrl()}/reset-password#token=${encodeURIComponent(token)}`, why = "You received this email because someone asked to reset the password for this address.";
  const a = `Use the button below to choose a new password for your ${NAME} account.`, b = "The link works once and for 15 minutes. If you did not ask for this, ignore this email. Your password stays the same.";
  return { subject: `Reset your ${NAME} password`, html: layout("Reset your password", "The link works for 15 minutes.", p(a) + button("Choose a new password", url) + p(b, `font-size:14px;line-height:21px;color:${MUTED};margin:0;`), why), text: `Choose a new password for your ${NAME} account:\n${url}\n\n${b}` + foot(why) };
}

export const testEmail = (): Email => ({ subject: `${NAME} emails are working`, html: layout("Emails are working", "Brevo is connected to your store.", p("Brevo is connected to your store. Order, shipping and password emails will come from this address."), `You received this because a test was run from the ${NAME} store.`), text: "Brevo is connected to your store. Order, shipping and password emails will come from this address." });

type QuoteLine = { title: string; option: string; quantity: number; price: number | null };
export type QuoteEmail = { id: string; number: number; name: string; company: string; email: string; phone: string; pincode: string; gstin: string | null; message: string | null; items: QuoteLine[] };
const quoteItem = (i: QuoteLine) => ({ name: i.title, option: i.option, qty: i.quantity });

/** To the shop, with everything needed to reply. */
export function quoteStoreEmail(q: QuoteEmail): Email {
  const admin = (process.env.ADMIN_URL || "http://localhost:9000/app").replace(/\/+$/, ""), url = `${admin}/quotes/${encodeURIComponent(q.id)}`, why = "Reply to this email to answer the customer.";
  const who: [string, string][] = [["Name", q.name], ["Company", q.company], ["Email", q.email], ["Mobile", `+91 ${q.phone}`], ["Delivery pincode", q.pincode], ...(q.gstin ? [["GSTIN", q.gstin] as [string, string]] : [])];
  const each = (i: QuoteLine) => (i.price == null ? "" : `${rs(i.price)} each online`);
  const body = button("Open in the admin", url) + table(who.map(([a, b]) => row(esc(a), esc(b))).join(""))
    + (q.items.length ? h2("Products") + table(q.items.map((i) => row(item(quoteItem(i)), each(i))).join("")) : "") + (q.message ? h2("Message") + p(esc(q.message).replace(/\n/g, "<br>")) : "");
  const text = [`Open in the admin: ${url}`, "", ...who.map(([a, b]) => `${a}: ${b}`), "", ...q.items.map((i) => itemText(quoteItem(i)) + (each(i) && `, ${each(i)}`)), ...(q.message ? ["", "Message:", q.message] : []), "", why].join("\n");
  return { subject: `Quote request ${q.number} from ${q.company}`, html: layout(`Quote request ${q.number}`, `${q.company}, ${q.name}`, body, why), text };
}
/** To the address typed in the form. It repeats nothing the visitor wrote, so the form cannot be used to send messages to strangers. */
export function quoteCustomerEmail(number: number, items: QuoteLine[]): Email {
  const why = `You received this email because this address was used to ask for a quote at ${NAME}.`, a = "We have your quote request. We will check it and reply with a price and delivery date.";
  const body = p(a) + p(`Request number: <b>${number}</b>`) + (items.length ? h2("Your list") + table(items.map((i) => row(item(quoteItem(i)), "")).join("")) : "") + p("To change something, message us on WhatsApp with your request number.", `margin:20px 0 0;font-size:14px;line-height:21px;color:${MUTED};`);
  return { subject: `We have your quote request ${number}`, html: layout("Quote request received", a, body, why), text: [a, "", `Request number: ${number}`, "", ...items.map((i) => itemText(quoteItem(i)))].join("\n") + foot(why) };
}

/** To the shop, from the contact page. */
export function contactEmail(m: { name: string; email: string; topic: string; order_number: string | null; message: string }): Email {
  const why = "Reply to this email to answer the customer.", facts: [string, string][] = [["Name", m.name], ["Email", m.email], ["Topic", m.topic], ...(m.order_number ? [["Order number", m.order_number] as [string, string]] : [])];
  return {
    subject: `${m.topic}: message from ${m.name}`, html: layout("New message", m.message.slice(0, 120), table(facts.map(([a, b]) => row(esc(a), esc(b))).join("")) + h2("Message") + p(esc(m.message).replace(/\n/g, "<br>")), why),
    text: [...facts.map(([a, b]) => `${a}: ${b}`), "", m.message, "", why].join("\n"),
  };
}

/** A small email with a message, one button and a way out. Used for everything a customer can stop. */
function note(subject: string, title: string, lines: string[], act: { label: string; url: string } | null, why: string, stop?: string, extra = "", extraText: string[] = []): Email {
  const end = stop ? p(`<a href="${esc(stop)}" style="color:${MUTED};">Stop these emails</a>`, "margin:24px 0 0;font-size:14px;") : "";
  return { subject, html: layout(title, lines[0], lines.map((x) => p(esc(x))).join("") + extra + (act ? button(act.label, act.url) : "") + end, why), text: [...lines, "", ...extraText, ...(act ? ["", `${act.label}: ${act.url}`] : []), ...(stop ? ["", `Stop these emails: ${stop}`] : [])].join("\n") + foot(why) };
}
export const backInStockEmail = (x: { name: string; option: string; handle: string }) => note(`Back in stock: ${x.name}`, "It is back in stock", [`${x.name}${x.option ? ` (${x.option})` : ""} is available again.`, "We cannot hold one for you, so order soon if you still need it."], { label: "View product", url: `${storeUrl()}/products/${encodeURIComponent(x.handle)}` }, `You asked ${NAME} to tell you once when this product is available. We will not email you about it again.`);
export const cartReminderEmail = (x: { first: string; cart: string; stop: string; items: { name: string; option: string; qty: number; total: number }[] }) => note("You left something in your cart", "Your cart is saved", [hi(x.first), "You did not finish your order. Your cart is still here if you want it. Stock and prices can change."], { label: "Return to your cart", url: `${storeUrl()}/cart#restore=${encodeURIComponent(x.cart)}` },
  `You received this one reminder because you entered this address at checkout on ${NAME}.`, x.stop, table(x.items.map((i) => row(item(i), rs(i.total))).join("")) + p("", "margin:0 0 8px;"), x.items.map((i) => `${itemText(i)}: ${rs(i.total)}`));
export const reviewRequestEmail = (x: { first: string; number: number; link: string; stop: string; items: { name: string }[] }) => note(x.items.length === 1 ? "How is your new product?" : "How are your new products?", "How did we do?", [hi(x.first), `You received order ${x.number} a few days ago. Does everything work as you expected? A short review helps other customers choose.`], { label: "Write a review", url: x.link },
  `You received this one email because you bought from ${NAME}.`, x.stop, table(x.items.map((i) => row(esc(i.name), "")).join("")) + p("", "margin:0 0 8px;"), x.items.map((i) => i.name));
export const priceDropEmail = (x: { first: string; stop: string; items: { name: string; handle: string; was: number; now: number }[] }) => note(x.items.length === 1 ? `Price drop: ${x.items[0].name}` : `${x.items.length} products on your wishlist are cheaper`, "Cheaper now", [hi(x.first), x.items.length === 1 ? "A product on your wishlist costs less now." : "Products on your wishlist cost less now.", "Prices can change again, and stock is not held for you."], { label: "Open your wishlist", url: `${storeUrl()}/wishlist` },
  `You received this because these products are on the wishlist in your ${NAME} account.`, x.stop, table(x.items.map((i) => row(`<a href="${esc(`${storeUrl()}/products/${encodeURIComponent(i.handle)}`)}" style="color:inherit;">${esc(i.name)}</a><br><span style="color:${MUTED};text-decoration:line-through;">${rs(i.was)}</span>`, rs(i.now))).join("")) + p("", "margin:0 0 8px;"), x.items.map((i) => `${i.name}: ${rs(i.now)}, was ${rs(i.was)}`));
export function cancelEmail(x: { first: string; number: number; paid: boolean; points: boolean }): Email {
  return note(`Order ${x.number} is cancelled`, "Your order is cancelled", [hi(x.first), `Order ${x.number} is cancelled, as you asked.`, x.paid ? "Your money goes back to the way you paid. Banks usually take 5 to 7 working days." : "No money was taken for this order.", ...(x.points ? ["The reward points you used are back on your account."] : [])], null, `You received this because you cancelled an order on ${NAME}.`);
}
export const orderChangeStoreEmail = (x: { number: number; what: string; lines: string[] }) => note(`Order ${x.number}: ${x.what}`, `Order ${x.number}: ${x.what}`, [...x.lines], null, "The customer did this from their account on your website.");
export const confirmSubscriptionEmail = (url: string) => note(`Confirm your ${NAME} newsletter`, "Confirm your email", [`Use the button below to get new products and deals from ${NAME}.`, "If you did not ask for this, ignore this email. You will not hear from us again."], { label: "Yes, sign me up", url }, `You received this email because this address was entered in the newsletter form at ${NAME}.`);
export const returnStoreEmail = (x: { id: string; number: string; name: string; email: string; kind: string; reason: string; note: string | null; items: { name: string; option: string; qty: number }[] }) => note(`Return request for order ${x.number}`, `Return request for order ${x.number}`, [`${x.name} (${x.email}) wants a ${x.kind === "refund" ? "refund" : "replacement"}.`, `Reason: ${x.reason}`, ...(x.note ? [x.note] : [])], { label: "Open in the admin", url: `${(process.env.ADMIN_URL || "http://localhost:9000/app").replace(/\/+$/, "")}/returns/${x.id}` }, "Reply to this email to answer the customer.", undefined, table(x.items.map((i) => row(item(i), "")).join("")) + p("", "margin:0 0 8px;"), x.items.map(itemText));
export function returnCustomerEmail(x: { first: string; number: string; status: "new" | "approved" | "declined" | "done"; kind: string; reply: string | null }): Email {
  const what = x.kind === "refund" ? "refund" : "replacement", say = { new: ["We have your return request", `We have your ${what} request for order ${x.number}. We will check it and email you the next steps. Please keep the item and its box.`], approved: ["Your return is approved", `Your ${what} request for order ${x.number} is approved.`], declined: ["About your return request", `We cannot accept the ${what} request for order ${x.number}.`], done: ["Your return is complete", `Your ${what} for order ${x.number} is complete.`] }[x.status];
  return note(`${say[0]}, order ${x.number}`, say[0], [hi(x.first), say[1], ...(x.reply ? x.reply.split(/\n+/) : [])], null, `You received this email because you asked to return an item from ${NAME}.`);
}
export const inviteEmail = (url: string) => note(`You are invited to the ${NAME} admin`, `Join the ${NAME} team`, [`You have been invited to help run the ${NAME} store.`, "Use the button below to choose your password. The link works for a short time and only once."], { label: "Accept invitation", url }, `You received this because someone at ${NAME} entered your address. If you did not expect it, ignore this email.`);

type LowItem = { title: string; option: string; left: number; sold: number };
/** To the shop: what to reorder. Long lists are cut, and the rest is in the admin. */
export function lowStockEmail(items: LowItem[]): Email {
  const url = `${(process.env.ADMIN_URL || "http://localhost:9000/app").replace(/\/+$/, "")}/reports?tab=reorder`, why = "You get this once a day while something is running low. Change it under Integrations in the admin.", out = items.filter((i) => !i.left).length, few = items.length - out, show = items.slice(0, 40), more = items.length - show.length;
  const lead = [out && `${out} sold out`, few && `${few} running low`].filter(Boolean).join(", "), left = (i: LowItem) => (i.left ? `${i.left} left` : "Sold out"), sold = (i: LowItem) => `${i.sold} sold in 30 days`;
  const body = p(`${esc(lead)}. Products that are sold out cannot be bought on your website.`) + table(show.map((i) => row(`${esc(i.title)}<br><span style="color:${MUTED};font-size:14px;">${i.option ? `${esc(i.option)}, ` : ""}${sold(i)}</span>`, `<b>${left(i)}</b>`)).join("")) + (more ? p(`And ${more} more in the admin.`, "margin:16px 0 0;") : "") + `<div style="height:20px;"></div>` + button("See the full list", url);
  return { subject: `Reorder list: ${lead}`, html: layout("What to reorder", lead, body, why), text: [`${lead}.`, "", ...show.map((i) => `${i.title}${i.option ? ` (${i.option})` : ""}: ${left(i)}, ${sold(i)}`), ...(more ? [`And ${more} more.`] : []), "", `See the full list: ${url}`, "", why].join("\n") };
}

export type VisitEmail = { id: string; kind: "store" | "video"; starts_at: Date | string; minutes: number; name: string; phone: string; email: string | null; product: string | null; note: string | null; address: string[]; map: string | null };
/** "Saturday 26 December, 11:30 am", on Indian time. */
export const visitTime = (d: Date | string) => { const f = (o: Intl.DateTimeFormatOptions) => new Date(d).toLocaleString("en-IN", { timeZone: "Asia/Kolkata", ...o }); return `${f({ weekday: "long" })} ${f({ day: "numeric", month: "long" })}, ${f({ hour: "numeric", minute: "2-digit" })}`; };
export function visitCustomerEmail(what: "booked" | "cancelled" | "soon", v: VisitEmail, byShop: boolean): Email {
  const thing = v.kind === "store" ? "store visit" : "video call", time = visitTime(v.starts_at), first = /^[\p{L}.'-]+/u.exec(v.name.split(" ")[0])?.[0] ?? "", why = `You received this because this address was used to book a ${thing} at ${NAME}.`, act = { label: "See your booking", url: `${storeUrl()}/visit/${encodeURIComponent(v.id)}` };
  if (what === "cancelled") return note(`Your ${thing} is cancelled`, `Your ${thing} is cancelled`, [hi(first), byShop ? `We are sorry, we had to cancel your ${thing} on ${time}. Please choose another time.` : `Your ${thing} on ${time} is cancelled, as you asked.`], { label: "Book another time", url: `${storeUrl()}/visit` }, why);
  return note(what === "soon" ? `Reminder: your ${thing}, ${time}` : `Your ${thing} is booked: ${time}`, what === "soon" ? "See you soon" : `Your ${thing} is booked`, [hi(first), `${time}, for about ${v.minutes} minutes.`, v.kind === "store" ? `Come to: ${v.address.join(", ")}` : `We will call you on WhatsApp at +91 ${v.phone}.`, ...(v.product ? [`You want to see: ${v.product}`] : []), "If you cannot make it, cancel it on the page below so that someone else can have the time."], act, why);
}
export const chatPersonEmail = (first: string) => note("A customer on WhatsApp is waiting for you", "A customer is waiting for you", ["The shopping helper has stopped in this chat so that you can answer.", `The chat began with: ${first}`, "WhatsApp only lets you reply within 24 hours of the customer's last message."], { label: "Open the chat", url: `${(process.env.ADMIN_URL || "http://localhost:9000/app").replace(/\/+$/, "")}/assistant?tab=person` }, "You received this because a customer asked for a person, or the helper could not answer.");
export const visitStoreEmail = (what: "booked" | "cancelled", v: VisitEmail) => note(`${v.kind === "store" ? "Store visit" : "Video call"} ${what}: ${visitTime(v.starts_at)}`, `${v.kind === "store" ? "Store visit" : "Video call"} ${what}`, [`${visitTime(v.starts_at)}, ${v.minutes} minutes.`, `${v.name}, +91 ${v.phone}${v.email ? `, ${v.email}` : ""}`, ...(v.product ? [`Wants to see: ${v.product}`] : []), ...(v.note ? [`Note: ${v.note}`] : [])], { label: "Open Visits", url: `${(process.env.ADMIN_URL || "http://localhost:9000/app").replace(/\/+$/, "")}/visits` }, "The customer did this on your website.");
/** The gift itself. The code is in the email, so whoever has it can pay with it. */
export function giftCardEmail(x: { code: string; amount: number; to: string; from: string; message: string; expires: Date | string | null }): Email {
  const until = x.expires ? `Use it before ${new Date(x.expires).toLocaleDateString("en-IN", { day: "numeric", month: "long", year: "numeric", timeZone: "Asia/Kolkata" })}, in one order or several.` : "Use it in one order or several.";
  return note(x.from ? `${x.from} sent you a ${NAME} gift card` : `Your ${NAME} gift card`, `A gift card worth ${rs(x.amount)}`, [hi(x.to), x.from ? `${x.from} sent you a gift card for ${NAME}.` : `Here is your gift card for ${NAME}.`, ...(x.message ? x.message.split(/\n+/) : [])], { label: "Choose something", url: storeUrl() }, `You received this because someone sent you a gift card from ${NAME}. Keep the code safe: anyone who has it can use it.`, undefined,
    p(`Your code: <b style="font-size:20px;letter-spacing:1px;">${esc(x.code)}</b>`) + p(esc(`Enter it at checkout under "Have a gift card?". ${until}`)), [`Your code: ${x.code}`, `Enter it at checkout under "Have a gift card?". ${until}`]);
}
