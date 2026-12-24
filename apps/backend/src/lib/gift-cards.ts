import { randomInt } from "crypto";
import type { MedusaContainer } from "@medusajs/framework/types";
import { ContainerRegistrationKeys, Modules } from "@medusajs/framework/utils";
import { z } from "@medusajs/framework/zod";
import { addToCartWorkflow, completeOrderWorkflow, createCartCreditLinesWorkflow, createTaxRatesWorkflow, deleteCartCreditLinesWorkflow, refreshPaymentCollectionForCartWorkflow } from "@medusajs/medusa/core-flows";
import { giftCardEmail } from "./emails";
import { EMAIL, extras, isDuplicate } from "./extras";
import { invalid, line, optional, text, words } from "./fields";
import { isGift, isGiftCard } from "./gift";
import { integration } from "./integrations";
import { emailsOn, sendEmail } from "./send-email";
import { isTest, listOrders } from "./shop-orders";

/* Gift cards count as payment. At checkout the money becomes a credit on the cart, so GST is worked out on the full price of the products.
 * Money chosen at checkout is held for two hours, so one card cannot be spent in two carts at the same time. */
export const REFERENCE = "gift-card", TYPE = "gift-card";
const HOLD = 2 * 3_600_000, DAY = 86_400_000, LETTERS = "23456789ABCDEFGHJKLMNPQRSTUVWXYZ";
const round = (n: number) => Math.round(n * 100) / 100, group = (s: string) => s.match(/.{4}/g)!.join("-");
const newCode = () => group(Array.from({ length: 16 }, () => LETTERS[randomInt(LETTERS.length)]).join(""));
/** Codes are read with or without dashes, in small or capital letters. */
export const readCode = (v: unknown) => { const s = String(v ?? "").toUpperCase().replace(/[^A-Z0-9]/g, ""); return s.length === 16 ? group(s) : null; };
export type CardRules = { amounts: number[]; min: number; max: number; months: number };
/** What can be bought, or null when gift cards are not for sale. */
export async function cardRules(): Promise<CardRules | null> { const v = await integration("gift_cards"); return v && { amounts: v.amounts.split(",").map(Number).filter((n) => n > 0), min: Number(v.min), max: Math.max(Number(v.max), Number(v.min)), months: Number(v.months) }; }
const alone = <T>(c: MedusaContainer, card_id: string, f: () => Promise<T>): Promise<T> => c.resolve(Modules.LOCKING).execute(`gift-card-${card_id}`, f, { timeout: 20 });
type Card = { id: string; code: string; blocked: boolean; test: boolean; expires_at: Date | null; amount: number };

/** What is left on each card, and what is being used in other carts right now. */
export async function balances(c: MedusaContainer, ids: string[], except?: string) {
  const out = new Map(ids.map((id) => [id, { left: 0, held: 0 }]));
  if (ids.length) for (const e of await extras(c).listGiftCardEntries({ card_id: ids, state: ["done", "held"] } as never, { take: 100_000, select: ["card_id", "state", "amount", "cart_id", "updated_at"] })) { const b = out.get(e.card_id)!; if (e.state === "done") b.left = round(b.left + e.amount); else if (e.cart_id !== except && +new Date(e.updated_at) > Date.now() - HOLD) b.held = round(b.held - e.amount); }
  return out;
}
const problem = async (k: Card | undefined) => !k ? "We cannot find that gift card. Check the code." : k.blocked ? "This gift card can no longer be used." : k.expires_at && +new Date(k.expires_at) < Date.now() ? "This gift card has expired." : k.test && (await integration("razorpay")) ? "This gift card is from a test order, so it has no value." : null;
/** Looks up a code for a customer. */
export async function lookUp(c: MedusaContainer, code: unknown) {
  const k = readCode(code), [card] = k ? await extras(c).listGiftCards({ code: k }, { take: 1 }) : [], bad = await problem(card); if (bad) throw invalid(bad);
  return { left: (await balances(c, [card.id])).get(card.id)!.left, expires_at: card.expires_at };
}

async function cartOf(c: MedusaContainer, id: string): Promise<any> {
  const { data: [x] } = await c.resolve(ContainerRegistrationKeys.QUERY).graph({ entity: "cart", fields: ["id", "completed_at", "total", "credit_line_total", "items.total", "items.variant_id", "items.metadata", "shipping_methods.id", "credit_lines.*"], filters: { id } });
  if (!x) throw invalid("This cart is no longer open. Reload the page.");
  return x;
}
const mine = (x: any) => ((x.credit_lines ?? []) as any[]).filter((l) => l?.reference === REFERENCE);
/** The most a gift card may pay here. A gift card cannot buy another gift card. */
const payable = (x: any) => round(Number(x.total) + mine(x).reduce((n, l) => n + Number(l.amount), 0) - (x.items as any[]).filter(isGiftCard).reduce((n, i) => n + Number(i.total), 0));
async function clear(c: MedusaContainer, x: any) {
  const l = mine(x); if (l.length) await deleteCartCreditLinesWorkflow(c).run({ input: { id: l.map((i) => i.id) } });
  for (const h of await extras(c).listGiftCardEntries({ cart_id: x.id, state: "held" }, { take: 10 })) await extras(c).updateGiftCardEntries({ id: h.id, state: "released" });
}
async function hold(c: MedusaContainer, cart_id: string, card_id: string, amount: number) {
  const s = extras(c), key = `cart:${cart_id}`, [h] = await s.listGiftCardEntries({ key }, { take: 1 }), v = { card_id, kind: "use" as const, state: "held" as const, amount: -amount, cart_id };
  if (h?.state === "done") throw invalid("This cart is already an order."); await (h ? s.updateGiftCardEntries({ id: h.id, ...v }) : s.createGiftCardEntries({ key, ...v }));
}
/** Puts a gift card on a cart. Without a code it works out again how much the card already on it pays, which is needed after every change of the cart. */
export async function useCard(c: MedusaContainer, cart_id: string, code: string | null, pay = false) {
  const x = await cartOf(c, cart_id), s = extras(c); if (x.completed_at) throw invalid("This cart is no longer open. Reload the page.");
  // Only gift cards are left: a delivery charge from before no longer belongs here.
  const post = (x.shipping_methods ?? []).filter(Boolean); if (pay && post.length && (x.items as any[]).length && (x.items as any[]).every(isGiftCard)) { await c.resolve(Modules.CART).deleteShippingMethods(post.map((m: any) => m.id)); await refreshPaymentCollectionForCartWorkflow(c).run({ input: { cart_id } }); }
  const id = mine(x)[0]?.reference_id, k = code ? readCode(code) : null; if (!code && !id) return null;
  const [card] = code ? (k ? await s.listGiftCards({ code: k }, { take: 1 }) : []) : await s.listGiftCards({ id }, { take: 1 }), bad = await problem(card);
  const drop = async () => { await clear(c, x); await refreshPaymentCollectionForCartWorkflow(c).run({ input: { cart_id } }); };
  if (bad) { if (!code) await drop(); throw invalid(bad); }
  return alone(c, card.id, async () => {
    const b = (await balances(c, [card.id], cart_id)).get(card.id)!, left = round(b.left - b.held), amount = round(Math.min(left, payable(x)));
    if (left <= 0) { if (!code) await drop(); throw invalid(b.left > 0 ? "This gift card is being used in another cart right now. Try again in two hours." : "Nothing is left on this gift card."); }
    if (amount <= 0) { if (!code) { await drop(); return null; } throw invalid("A gift card cannot pay for another gift card."); }
    const old = mine(x)[0];
    if (mine(x).length !== 1 || old.reference_id !== card.id || Number(old.amount) !== amount || Number(old.metadata?.left) !== left) {
      await clear(c, x);
      await createCartCreditLinesWorkflow(c).run({ input: [{ cart_id, amount, reference: REFERENCE, reference_id: card.id, metadata: { left, last: card.code.slice(-4) } }] });
      await refreshPaymentCollectionForCartWorkflow(c).run({ input: { cart_id } });
    }
    if (pay) await hold(c, cart_id, card.id, amount);
    return { amount, left };
  });
}
export async function dropCard(c: MedusaContainer, cart_id: string) { const x = await cartOf(c, cart_id); if (x.completed_at) return; await clear(c, x); await refreshPaymentCollectionForCartWorkflow(c).run({ input: { cart_id } }); }
/** Runs just before an order is made: the money must still be on the card, and the cart must not have become cheaper than what the card pays. */
export async function checkCard(c: MedusaContainer, cart_id: string) {
  const x = await cartOf(c, cart_id), l = mine(x); if (x.completed_at || !l.length) return;
  const [card] = await extras(c).listGiftCards({ id: l[0].reference_id }, { take: 1 }), amount = Number(l[0].amount), bad = l.length > 1 || amount > payable(x) + 0.001 ? "Your cart has changed. Reload the page and try again." : await problem(card); if (bad) throw invalid(bad);
  await alone(c, card.id, async () => { const b = (await balances(c, [card.id], cart_id)).get(card.id)!; if (round(b.left - b.held) < amount) throw invalid("There is no longer enough on this gift card. Remove it from your cart and try again."); await hold(c, cart_id, card.id, amount); });
}

export const CardBody = z.object({
  cart_id: z.string().regex(/^cart_[A-Za-z0-9]{20,40}$/), amount: z.number({ message: "Choose an amount." }).int("Use whole rupees."), to_name: line("the name of the person who gets it", 60), to_email: optional(z.string().toLowerCase().max(200).regex(EMAIL, "Enter a valid email address.")),
  from_name: line("your name", 60), message: text("the message", 300), send_on: optional(z.string().regex(/^\d{4}-\d{2}-\d{2}$/, "Choose a day.")),
});
/** Puts a new gift card in a cart. Codes and points do not make it cheaper, and it has no GST. */
export async function buyCard(c: MedusaContainer, b: z.output<typeof CardBody>) {
  const r = await cardRules(); if (!r) throw invalid("Gift cards are not for sale right now.");
  if (!r.amounts.includes(b.amount) && (b.amount < r.min || b.amount > r.max)) throw invalid(`Choose an amount from ₹${r.min.toLocaleString("en-IN")} to ₹${r.max.toLocaleString("en-IN")}.`);
  const day = b.send_on ? +new Date(`${b.send_on}T00:00:00+05:30`) : null; if (day !== null && !(day < Date.now() + 180 * DAY)) throw invalid("Choose a day in the next six months.");
  const query = c.resolve(ContainerRegistrationKeys.QUERY), { data: [had] } = await query.graph({ entity: "tax_rate", fields: ["id"], filters: { code: TYPE } });
  if (!had) { const { data: regions } = await query.graph({ entity: "tax_region", fields: ["id", "parent_id"] }); await createTaxRatesWorkflow(c).run({ input: regions.filter((x) => !x.parent_id).map((x) => ({ tax_region_id: x.id, name: "No GST on gift cards", code: TYPE, rate: 0, rules: [{ reference: "product_type", reference_id: TYPE }] })) }); }
  const { cart_id, amount, ...gift_card } = b;
  await addToCartWorkflow(c).run({ input: { cart_id, items: [{ title: "Gift card", product_title: "Gift card", variant_title: `For ${b.to_name}`, product_type: "Gift card", product_type_id: TYPE, quantity: 1, unit_price: amount, is_tax_inclusive: true, is_discountable: false, requires_shipping: false, metadata: { gift_card: { ...gift_card, send_on: day !== null && day > Date.now() ? b.send_on : null } } }] as never } });
}

type New = { key: string; amount: number; months: number; to_name: string; to_email: string | null; from_name: string; message: string; send_on?: string | null; test?: boolean; order_id?: string; order_number?: string; by?: string; note?: string };
/** Makes a card with its first money. Asking twice with the same key gives the same card. */
export async function makeCard(c: MedusaContainer, n: New) {
  const s = extras(c), { months, note, ...x } = n, expires_at = new Date(Date.now() + 5.5 * 3_600_000); expires_at.setUTCMonth(expires_at.getUTCMonth() + months); expires_at.setUTCHours(18, 29, 59, 0);
  const card = await s.createGiftCards({ ...x, code: newCode(), expires_at, send_on: n.send_on ? new Date(`${n.send_on}T09:00:00+05:30`) : null }).catch(async (e) => { if (!isDuplicate(e)) throw e; return (await s.listGiftCards({ key: n.key }, { take: 1 }))[0]; });
  await s.createGiftCardEntries({ card_id: card.id, kind: "issue", amount: card.amount, key: `issue:${card.id}`, order_id: n.order_id, order_number: n.order_number, by: n.by, note }).catch((e) => { if (!isDuplicate(e)) throw e; });
  return card;
}
/** Sends every card whose day has come. */
export async function sendCards(c: MedusaContainer, only?: string[]) {
  if (!(await emailsOn())) return;
  for (const k of await extras(c).listGiftCards({ sent_at: null, blocked: false, to_email: { $ne: null }, $or: [{ send_on: null }, { send_on: { $lte: new Date() } }], ...(only ? { id: only } : {}) } as never, { take: 200 })) await sendCard(c, k.id);
}
export async function sendCard(c: MedusaContainer, id: string, again = false) {
  const s = extras(c), [k] = await s.listGiftCards({ id }, { take: 1 }); if (!k?.to_email) return false;
  const ok = await sendEmail(c, { to: k.to_email, template: "gift-card", key: `gift-card-${k.id}${again ? `-${Date.now()}` : ""}`, resource: k.id, email: giftCardEmail({ code: k.code, amount: k.amount, to: k.to_name, from: k.from_name, message: k.message, expires: k.expires_at }) });
  if (ok) await s.updateGiftCards({ id, sent_at: new Date() }); return ok;
}
const FIELDS = ["id", "display_id", "status", "created_at", "payment_status", "items.id", "items.quantity", "items.unit_price", "items.requires_shipping", "items.variant_id", "items.metadata", "payment_collections.payments.provider_id"];
/** What the buyer wrote. It was checked when the card went into the cart, but a cart can be changed afterwards. */
const labels = (g: any) => { const s = (v: unknown, n: number) => (typeof v === "string" ? v.trim().slice(0, n) : ""), mail = s(g.to_email, 200).toLowerCase(), day = s(g.send_on, 10); return { to_name: s(g.to_name, 60) || "You", to_email: EMAIL.test(mail) ? mail : null, from_name: s(g.from_name, 60), message: s(g.message, 300), send_on: /^\d{4}-\d{2}-\d{2}$/.test(day) && !Number.isNaN(+new Date(day)) ? day : null }; };
/** Makes the cards that were bought in paid orders, and marks gift wrap as part of the parcel. */
export async function issueCards(c: MedusaContainer, filters: object = { created_at: { $gte: new Date(Date.now() - 3 * DAY) } }) {
  const months = Number((await integration("gift_cards"))?.months ?? 12), orders = c.resolve(Modules.ORDER);
  for (const o of (await listOrders(c, FIELDS, filters, 1000)).rows) {
    const bought = (o.items as any[]).filter(isGiftCard), extra = (o.items as any[]).filter((i) => isGiftCard(i) || isGift(i)); if (!extra.length || o.status !== "pending") continue;
    const test = isTest(o), only = (o.items as any[]).every(isGiftCard), ids: string[] = [];
    // These lines are packed with the rest, or the order would never count as sent.
    if (!only) for (const i of extra) if (!i.requires_shipping) await orders.updateOrderLineItems(i.id, { requires_shipping: true });
    if (!bought.length || !(test || o.payment_status === "captured")) continue;
    for (const i of bought) for (let n = 0; n < Number(i.quantity); n++) { const g = labels(i.metadata.gift_card); ids.push((await makeCard(c, { key: `${i.id}:${n}`, amount: Number(i.unit_price), months, ...g, test, order_id: o.id, order_number: String(o.display_id) })).id); }
    await sendCards(c, ids);
    // Nothing has to be packed.
    if (only) await completeOrderWorkflow(c).run({ input: { orderIds: [o.id] } });
  }
}
/** Turns held money into spent money once its cart has become an order. */
export async function settleCards(c: MedusaContainer) {
  const s = extras(c), query = c.resolve(ContainerRegistrationKeys.QUERY);
  for (const h of await s.listGiftCardEntries({ state: "held" }, { take: 1000, order: { created_at: "DESC" } })) {
    const { data: [l] } = await query.graph({ entity: "order_cart", fields: ["order_id"], filters: { cart_id: h.cart_id } as never }) as { data: any[] }; if (!l) continue;
    const { data: [o] } = await query.graph({ entity: "order", fields: ["id", "display_id", "status"], filters: { id: l.order_id } });
    await s.updateGiftCardEntries({ id: h.id, state: "done", order_id: l.order_id, order_number: String(o?.display_id ?? "") }); if (o?.status === "canceled") await undoCards(c, l.order_id);
  }
  await issueCards(c);
}
/** A cancelled order gives the money back to the card, and stops the cards that were bought in it. */
export async function undoCards(c: MedusaContainer, order_id: string) {
  const s = extras(c);
  for (const u of await s.listGiftCardEntries({ order_id, kind: "use", state: "done" }, { take: 10 })) await s.createGiftCardEntries({ card_id: u.card_id, kind: "back", amount: -u.amount, key: `back:${order_id}:${u.card_id}`, order_id, order_number: u.order_number }).catch((e) => { if (!isDuplicate(e)) throw e; });
  for (const k of await s.listGiftCards({ order_id, blocked: false }, { take: 1000 })) await s.updateGiftCards({ id: k.id, blocked: true });
}
/** The cards bought in one order, for the page that thanks the buyer. The order id works like a key, as on the rest of that page. */
export async function cardsOf(c: MedusaContainer, order_id: string) { return (await extras(c).listGiftCards({ order_id, blocked: false }, { take: 100, order: { created_at: "ASC" } })).map((k) => ({ id: k.id, code: k.code, amount: k.amount, to_name: k.to_name, to_email: k.to_email, send_on: k.send_on, sent: !!k.sent_at, expires_at: k.expires_at })); }
export const NewCard = z.object({ amount: z.number({ message: "Enter an amount." }).int("Use whole rupees.").min(1, "Enter an amount.").max(500_000, "Use an amount up to ₹5,00,000."), months: z.number().int().min(1).max(60), to_name: line("the name of the person who gets it", 60), to_email: optional(z.string().toLowerCase().max(200).regex(EMAIL, "Enter a valid email address.")), message: text("the message", 300), note: words("the note", 200) });
export const cardLock = alone;
