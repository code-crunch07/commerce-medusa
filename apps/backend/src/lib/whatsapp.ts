import { createHmac, timingSafeEqual } from "crypto";
import type { MedusaContainer } from "@medusajs/framework/types";
import { ContainerRegistrationKeys, Modules } from "@medusajs/framework/utils";
import { addToCartWorkflow, createCartWorkflow } from "@medusajs/medusa/core-flows";
import { answer, type Chat, choices, type Entry, type Item, noteChat, problemOf, products, rs, scrub } from "./assistant";
import { chatPersonEmail, storeUrl } from "./emails";
import { extras, sign } from "./extras";
import { invalid } from "./fields";
import { base, integration, lock, unlock, type Values } from "./integrations";
import { getShop } from "./menus";
import { sendEmail, shopEmail } from "./send-email";

/*
 * The shopping helper on WhatsApp. It thinks with lib/assistant, and this file turns answers into WhatsApp messages.
 * Nothing goes into a cart before the customer has seen the exact product and price and said yes. They pay on the website.
 */
const API = "v27.0", DAY = 86_400_000;
/** Answers one customer can get in a day. */
const MOST = 60;
const graph = () => `${base("WHATSAPP_API_URL", "https://graph.facebook.com")}/${API}`;
const cut = (s: string, n: number) => (s.length > n ? `${s.slice(0, n - 3).trimEnd()}...` : s);

export function genuine(secret: string, raw: Buffer, header: unknown) { const a = Buffer.from(createHmac("sha256", secret).update(raw).digest("hex")), b = Buffer.from(String(header ?? "").replace(/^sha256=/, "")); return a.length === b.length && timingSafeEqual(a, b); }
async function post(v: Values, path: string, body: unknown) {
  const r = await fetch(`${graph()}/${path}`, { method: "POST", headers: { authorization: `Bearer ${v.token}`, "content-type": "application/json" }, body: JSON.stringify(body), signal: AbortSignal.timeout(15_000) }), j = (await r.json().catch(() => ({}))) as { error?: { message?: string; code?: number } };
  if (!r.ok) throw new Error(`WhatsApp said ${j.error?.code ?? r.status}: ${j.error?.message ?? "no reason"}`);
}
/** Someone who hides their number has an id such as IN.123 instead, which is sent in another field. */
const send = (v: Values, to: string, message: Record<string, unknown>) => post(v, `${v.phone_id}/messages`, { messaging_product: "whatsapp", recipient_type: "individual", ...(to.includes(".") ? { recipient: to } : { to }), ...message });
/** Checks the token, number and app secret with Meta, and asks Meta to send this account's messages to the app. */
export async function checkWhatsApp(v: Values) {
  const proof = createHmac("sha256", v.app_secret).update(v.token).digest("hex"), none = () => { throw invalid("No answer from Meta. Try again in a minute."); }, auth = { authorization: `Bearer ${v.token}` };
  const r = await fetch(`${graph()}/${v.phone_id}?fields=display_phone_number,verified_name&appsecret_proof=${proof}`, { headers: auth, signal: AbortSignal.timeout(15_000) }).catch(none), j = (await r.json().catch(() => ({}))) as { display_phone_number?: string; error?: { message?: string } };
  if (!r.ok) throw invalid(/appsecret_proof/i.test(j.error?.message ?? "") ? "The app secret does not belong to this access token. Copy it again from App settings, Basic." : r.status === 401 || /token/i.test(j.error?.message ?? "") ? "Meta did not accept the access token. Copy it again." : `Meta did not find this phone number ID, or the token may not use it (${r.status}).`);
  const s = await fetch(`${graph()}/${v.account_id}/subscribed_apps`, { method: "POST", headers: auth, signal: AbortSignal.timeout(15_000) }).catch(none);
  if (!s.ok) throw invalid(`The number works, but Meta did not accept the WhatsApp Business Account ID (${s.status}). Check the ID and the token's permissions.`);
  return `Meta accepted your details for ${j.display_phone_number ?? "your number"}. Now paste the webhook address and verify token in Meta.`;
}

type Row = Chat & { first: string; visitor: string; contact: string; seen: string[] | null; heard_at: Date | null; person: Date | null; cart_id: string | null; created_at: Date };
type Incoming = { id: string; who: string; to: string; at: number; text?: string; tap?: string; other?: boolean };
type Ctx = { c: MedusaContainer; v: Values; to: string; id: string };
const row = async (c: MedusaContainer, id: string) => (await extras(c).retrieveShopChat(id)) as unknown as Row;
const save = (c: MedusaContainer, id: string, d: Partial<Record<keyof Row, unknown>>) => extras(c).updateShopChats({ id, ...d } as never);
const log = async (x: Ctx, ...l: Entry[]) => { const { messages } = await row(x.c, x.id); if (messages.length < 300) await save(x.c, x.id, { messages: [...messages, ...l] }); };

/* What the customer sees */
type Button = [id: string, title: string];
const text = (x: Ctx, body: string) => send(x.v, x.to, { type: "text", text: { body: cut(body, 4000), preview_url: false } });
const interactive = (x: Ctx, i: Record<string, unknown>) => send(x.v, x.to, { type: "interactive", interactive: i });
const photo = (u: string | null | undefined) => (!u ? null : u.startsWith("/") ? storeUrl() + u : u);
async function buttons(x: Ctx, body: string, l: Button[], image?: string | null) {
  const m = { type: "button", body: { text: cut(body, 1000) }, action: { buttons: l.slice(0, 3).map(([id, title]) => ({ type: "reply", reply: { id, title } })) } };
  // A photo that WhatsApp does not take must not cost the customer the answer.
  if (image) try { return await interactive(x, { ...m, header: { type: "image", image: { link: image } } }); } catch { /* sent without the photo below */ }
  await interactive(x, m);
}
const link = (x: Ctx, body: string, title: string, url: string) => interactive(x, { type: "cta_url", body: { text: cut(body, 1000) }, action: { name: "cta_url", parameters: { display_text: title, url } } });
const PAGES: Record<string, [string, string]> = { track: ["Track your order", "/track"], returns: ["How returns work", "/help/returns"], shipping: ["Shipping details", "/help/shipping"], payments: ["Payment details", "/help/payments"], size_guide: ["Open the size guide", "/guides"], contact: ["Contact us", "/contact"] };
/** One line for the price: "₹900" or "From ₹900". */
const price = (p: Pick<Item, "variants">) => { const l = p.variants.map((v) => v.price), a = Math.min(...l); return a === Math.max(...l) ? rs(a) : `From ${rs(a)}`; };

/* Choosing the options, then a yes to the exact product and price */
type Picked = { name: string; value: string }[];
const fits = (p: Item, l: Picked) => p.variants.filter((v) => l.every((x) => v.attrs[x.name] === x.value));
const open = (p: Item, l: Picked) => choices({ variants: fits(p, l) }).filter((o) => o.values.length > 1 && !l.some((x) => x.name === o.name));
const chosen = (p: Item, l: Picked) => { const f = fits(p, l); return f.length && !open(p, l).length ? f[0] : null; };
const code = (l: Picked) => new URLSearchParams(l.map((x) => [x.name, x.value])).toString();
async function offer(x: Ctx, p: Item, l: Picked, say = "") {
  if (!fits(p, l).length) { l = []; say = "That one has just sold out. These are still here."; }
  const next = open(p, l)[0], v = chosen(p, l), image = photo((v ?? fits(p, l)[0]).image ?? p.image), about = [say, `*${p.name}*`, p.facts].filter(Boolean).join("\n");
  if (v) {
    const picked = Object.values(v.attrs).join(", ");
    // The question comes once, at the end.
    const intro = [say.split(/(?<=[.!?।])\s+/).filter((q) => !q.endsWith("?")).join(" "), `*${p.name}*`, p.facts].filter(Boolean).join("\n");
    // Kept with every option, so that a typed yes also means this exact one.
    await log(x, { text: "Shall I add this one to your cart?", offer: { id: p.handle, choices: Object.entries(v.attrs).map(([name, value]) => ({ name, value })) } });
    return buttons(x, `${intro}\n${picked ? `${picked}\n` : ""}${rs(v.price)}\n\nShall I add this one to your cart?`, [[`a:${v.id}`, "Yes, add it"], ["no", "Not now"]], image);
  }
  const rows: Button[] = next!.values.map((value) => [`o:${p.id}:${code([...l, { name: next!.name, value }])}`, cut(value, 24)]), ask = `Choose: ${next!.name.toLowerCase()}`;
  if (rows.length > 10 || rows.some(([id]) => id.length > 190)) return link(x, `${about}\n${price(p)}\n\nThis one has many options. Choose yours on the website, or type it here.`, "See the options", `${storeUrl()}/products/${encodeURIComponent(p.handle)}`);
  if (rows.length <= 3 && new Set(rows.map(([, t]) => cut(t, 20))).size === rows.length) return buttons(x, `${about}\n${price({ variants: fits(p, l) })}\n\n${ask}`, rows.map(([id, t]) => [id, cut(t, 20)]), l.length ? null : image);
  if (image && !l.length) await send(x.v, x.to, { type: "image", image: { link: image } }).catch(() => undefined);
  await interactive(x, { type: "list", body: { text: cut(`${about}\n${price({ variants: fits(p, l) })}\n\n${ask}`, 4000) }, action: { button: "Choose", sections: [{ title: cut(next!.name, 24), rows: rows.map(([id, title]) => ({ id, title })) }] } });
}

/* The cart */
type Bag = { id: string; completed_at: string | null; item_total: number; items: { variant_id: string | null; title: string; variant_title: string | null; product_title: string | null; quantity: number }[] };
/** The customer's cart that is not ordered yet, also from an earlier chat. */
async function bag(x: Ctx): Promise<Bag | null> {
  const { visitor } = await row(x.c, x.id), [last] = await extras(x.c).listShopChats({ visitor, cart_id: { $ne: null } } as never, { take: 1, order: { created_at: "DESC" } }); if (!last?.cart_id) return null;
  const { data: [cart] } = await x.c.resolve(ContainerRegistrationKeys.QUERY).graph({ entity: "cart", fields: ["id", "completed_at", "item_total", "items.*"], filters: { id: last.cart_id } });
  return cart && !cart.completed_at ? (cart as unknown as Bag) : null;
}
async function newCart(c: MedusaContainer) {
  const { data: [region] } = await c.resolve(ContainerRegistrationKeys.QUERY).graph({ entity: "region", fields: ["id"], filters: { currency_code: "inr" } });
  return (await createCartWorkflow(c).run({ input: { region_id: region.id, currency_code: "inr", sales_channel_id: (await channel(c))! } })).result.id;
}
const channel = async (c: MedusaContainer) => (await c.resolve(Modules.STORE).listStores({}, { take: 1 }))[0]?.default_sales_channel_id ?? undefined;
const DONE: Button[] = [["pay", "Order and pay"], ["more", "Keep looking"]];
async function add(x: Ctx, variant: string) {
  const p = (await products(x.c, await channel(x.c))).find((q) => q.variants.some((v) => v.id === variant)), v = p?.variants.find((q) => q.id === variant);
  if (!p || !v) return text(x, "That one has just sold out. Tell me what you liked about it, and I will find something close.");
  let cart = await bag(x);
  // A second tap on the same button adds nothing.
  if (cart?.items?.some((i) => i.variant_id === variant)) return buttons(x, `${p.name} is already in your cart. You can change the quantity on the website before you pay.`, DONE);
  const id = cart?.id ?? (await newCart(x.c));
  try { await addToCartWorkflow(x.c).run({ input: { cart_id: id, items: [{ variant_id: variant, quantity: 1 }] } }); }
  catch (e) { x.c.resolve(ContainerRegistrationKeys.LOGGER).warn(`WhatsApp helper could not add to the cart: ${(e as Error).message}`); return text(x, "I could not add that one. It may have just sold out. Shall I look for something close?"); }
  await noteChat(x.c, await row(x.c, x.id), "added", p.handle, Object.values(v.attrs).join(", "), id);
  cart = await bag(x);
  await buttons(x, `Added to your cart:\n*${p.name}*${Object.keys(v.attrs).length ? `\n${Object.values(v.attrs).join(", ")}` : ""}\n\n${(cart?.items.length ?? 1) > 1 ? `${cart!.items.length} products, ` : ""}${rs(Number(cart?.item_total ?? v.price))} before delivery.`, DONE);
}
async function pay(x: Ctx) {
  const cart = await bag(x); if (!cart?.items?.length) return text(x, "Your cart is empty. Tell me what you are looking for, and I will show you what we have.");
  await log(x, { note: true, text: "The customer was sent the link to check the cart, enter the address and pay." });
  await link(x, `Your order:\n${cart.items.map((i) => `${i.quantity} x ${i.product_title ?? i.title}${i.variant_title && i.variant_title !== "Default" ? `, ${i.variant_title}` : ""}`).join("\n")}\n\n${rs(Number(cart.item_total))} before delivery.\n\nOpen your cart to enter your address and pay. We never ask for a card number, UPI PIN or OTP in this chat.`, "Open my cart", `${storeUrl()}/cart#restore=${cart.id}`);
}
/** The helper stops, and the shop answers from the admin. */
async function toPerson(x: Ctx, say = "") {
  await save(x.c, x.id, { person: new Date() });
  await text(x, `${say ? `${say}\n\n` : ""}A person from the shop will answer you here. You can add more details in the meantime.`);
  const { first } = await row(x.c, x.id); await sendEmail(x.c, { to: await shopEmail(), template: "chat-person", key: `chat-person-${x.id}-${Date.now()}`, resource: x.id, email: chatPersonEmail(first) });
}

const PERSON = /^(?:(?:talk|speak|connect|chat)\s+(?:to|with|me to)\s+)?(?:an?\s+|the\s+)?(?:real\s+)?(?:person|human|agent|owner|staff|insaan)[.!?]*$/i;
async function said(x: Ctx, typed: string) {
  if (PERSON.test(typed.trim())) { await log(x, { me: true, text: scrub(typed) }); return toPerson(x); }
  const chat = await row(x.c, x.id), today = (await extras(x.c).listShopChats({ visitor: chat.visitor, heard_at: { $gt: new Date(Date.now() - DAY) } } as never, { take: 50, select: ["id", "turns"] })).reduce((s, r) => s + r.turns, 0), asked = chat.messages.filter((e) => !e.me && !e.note && !e.staff).at(-1)?.offer;
  let a: Awaited<ReturnType<typeof answer>>;
  try { if (today >= MOST) throw new Error("one customer reached the daily number of answers"); a = await answer(x.c, chat, typed, await channel(x.c), true); }
  catch (e) { problemOf(x.c, e); await log(x, { me: true, text: scrub(typed) }); return toPerson(x, "I cannot answer this by myself right now."); }
  const l = await products(x.c), p = a.offer && l.find((q) => q.id === a.offer!.id);
  if (a.next === "person") return toPerson(x, a.say);
  if (a.next === "add" && p) {
    const v = chosen(p, a.offer!.choices), before = asked?.id === p.handle ? chosen(p, asked.choices) : null;
    return v && before?.id === v.id ? add(x, v.id) : offer(x, p, a.offer!.choices);
  }
  if (a.next === "delivery") return pay(x);
  if (p) return offer(x, p, a.offer!.choices, a.say);
  if (a.link) return link(x, a.say, ...([PAGES[a.link][0], storeUrl() + PAGES[a.link][1]] as [string, string]));
  const quick = [...new Set(a.replies.filter((r) => r.length <= 20))];
  if (quick.length && !a.show.length) await buttons(x, a.say, quick.map((r) => [`t:${r}`, r])); else await text(x, a.say);
  for (const s of a.show) await buttons(x, [`*${s.name}*`, s.why || s.facts, price(s)].filter(Boolean).join("\n"), [[`l:${s.id}`, "I like this one"]], photo(s.image));
}
async function tapped(x: Ctx, id: string) {
  const [kind, rest] = [id.slice(0, 2), id.slice(2)];
  if (kind === "t:") return said(x, rest);
  if (kind === "a:") return add(x, rest);
  if (id === "pay") return pay(x);
  if (id === "no" || id === "more") { const say = "Sure. What else are you looking for?"; await log(x, { note: true, text: id === "no" ? "The customer tapped Not now." : "The customer wants to keep looking." }, { text: say }); return text(x, say); }
  if (kind === "l:" || kind === "o:") {
    const pid = rest.split(":")[0], p = (await products(x.c, await channel(x.c))).find((q) => q.id === pid); if (!p) return text(x, "That one has just sold out. Tell me what you liked about it, and I will find something close.");
    if (kind === "l:") await log(x, { note: true, text: `The customer tapped ${p.name}.` });
    return offer(x, p, [...new URLSearchParams(rest.slice(pid.length + 1))].map(([name, value]) => ({ name, value })), kind === "l:" ? "Good choice." : "");
  }
}

/* One customer at a time, in order. Several short messages in a row get one answer. */
const lines = new Map<string, Promise<unknown>>(), waiting = new Map<string, Incoming[]>();
export function inTurn<T>(visitor: string, f: () => Promise<T>): Promise<T> { const p = (lines.get(visitor) ?? Promise.resolve()).catch(() => undefined).then(f), q = p.catch(() => undefined); lines.set(visitor, q); void q.then(() => { if (lines.get(visitor) === q) lines.delete(visitor); }); return p; }
export function receive(c: MedusaContainer, body: unknown) {
  const found: Incoming[] = [], logger = c.resolve(ContainerRegistrationKeys.LOGGER);
  for (const e of (body as any)?.entry ?? []) for (const { value: d, field } of e?.changes ?? []) {
    if (field !== "messages") continue;
    for (const s of d?.statuses ?? []) if (s?.status === "failed") logger.warn(`WhatsApp did not deliver a message: ${s.errors?.[0]?.code ?? ""} ${s.errors?.[0]?.title ?? ""}`);
    for (const m of d?.messages ?? []) {
      const to = m?.from || m?.from_user_id, i = m?.interactive; if (!to || !m.id || ["reaction", "system", "unsupported"].includes(m.type)) continue;
      const tap = i?.button_reply?.id ?? i?.list_reply?.id, typed = m.text?.body ?? m.button?.text;
      found.push({ id: String(m.id), to: String(to), who: sign("whatsapp-visitor", String(m.from_user_id || m.from)), at: Number(m.timestamp) * 1000 || Date.now(), ...(tap ? { tap: String(tap) } : typed ? { text: String(typed) } : { other: true }), phone: d.metadata?.phone_number_id } as Incoming & { phone?: string });
    }
  }
  for (const m of found) {
    const l = waiting.get(m.who);
    if (l) { l.push(m); continue; }
    waiting.set(m.who, [m]);
    void inTurn(m.who, async () => { await new Promise((r) => setTimeout(r, 1500)); const all = waiting.get(m.who)!; waiting.delete(m.who); await handle(c, all); }).catch((e) => { logger.error(`WhatsApp helper: ${(e as Error).message}`); });
  }
}
async function handle(c: MedusaContainer, all: (Incoming & { phone?: string })[]) {
  const v = await integration("whatsapp"); if (!v) return;
  const s = extras(c), now = Date.now(), [old] = (await s.listShopChats({ visitor: all[0].who } as never, { take: 1, order: { created_at: "DESC" } })) as unknown as Row[], seen = old?.seen ?? [];
  const l = all.filter((m, i) => m.phone === v.phone_id && !seen.includes(m.id) && all.findIndex((y) => y.id === m.id) === i && m.at > now - 23 * 3_600_000); if (!l.length) return;
  const last = l.at(-1)!, fresh = !old || !old.heard_at || new Date(old.heard_at).getTime() < now - DAY || (!old.person && old.turns >= 40), known = { seen: [...seen, ...l.map((m) => m.id)].slice(-60), heard_at: new Date(), contact: lock(last.to) };
  const id = fresh ? (await s.createShopChats({ first: scrub(l.find((m) => m.text)?.text ?? "Sent something other than text"), messages: [], visitor: last.who, ...known } as never) as unknown as Row).id : (await save(c, old.id, known), old.id), x: Ctx = { c, v, to: last.to, id };
  if (!fresh && old.person) { await log(x, ...l.map((m): Entry => (m.text || m.tap?.startsWith("t:") ? { me: true, text: scrub(m.text ?? m.tap!.slice(2)) } : { note: true, text: m.tap ? "The customer tapped a button." : "The customer sent a photo, voice message or file. It cannot be shown here." }))); return; }
  // Blue ticks and "typing", which end when the answer arrives.
  await post(v, `${v.phone_id}/messages`, { messaging_product: "whatsapp", status: "read", message_id: last.id, typing_indicator: { type: "text" } }).catch(() => undefined);
  if (!old) await text(x, `Welcome to ${(await getShop(c)).name}. I am the shop's AI shopping helper. I can show you products and prepare your order. The shop can read this chat. Type "person" at any time to reach someone.`);
  for (let i = 0; i < l.length; i++) {
    if (l[i].tap) await tapped(x, l[i].tap!);
    else if (l[i].text) { let t = l[i].text!; while (l[i + 1]?.text) t += `\n${l[++i].text}`; await said(x, t); }
    else { await log(x, { note: true, text: "The customer sent a photo, voice message or file, which you cannot open." }); await text(x, "I can only read text for now. Please type what you are looking for, or type \"person\" to reach someone from the shop."); }
    if ((await row(c, id)).person) { const rest = l.slice(i + 1).filter((m) => m.text); if (rest.length) await log(x, ...rest.map((m): Entry => ({ me: true, text: scrub(m.text!) }))); return; }
  }
}

/* For the admin */
export const reachable = (r: { heard_at: Date | string | null }) => !!r.heard_at && new Date(r.heard_at).getTime() > Date.now() - DAY + 60_000;
/** Where a customer writes from, for the shop only. */
export const numberOf = (contact: string | null) => { if (!contact) return null; try { const t = unlock(contact); return t.includes(".") ? "(number hidden)" : `+${t}`; } catch { return null; } };
export async function reply(c: MedusaContainer, id: string, words: string) {
  const first = await row(c, id); if (!first.visitor) throw invalid("Only WhatsApp chats can be answered here.");
  await inTurn(first.visitor, async () => {
    const r = await row(c, id), v = await integration("whatsapp"); if (!v) throw invalid("Switch on the WhatsApp helper under Integrations first.");
    if (!reachable(r)) throw invalid("WhatsApp only lets you reply within 24 hours of the customer's last message.");
    const x: Ctx = { c, v, to: unlock(r.contact), id };
    try { await text(x, words); } catch (e) { throw invalid(`Not sent. ${(e as Error).message}`); }
    await save(c, id, { person: r.person ?? new Date() }); await log(x, { staff: true, text: words });
  });
}
export const resume = async (c: MedusaContainer, id: string) => { const r = await row(c, id); await inTurn(r.visitor ?? id, () => save(c, id, { person: null })); };
