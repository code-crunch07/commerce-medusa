import type { MedusaContainer } from "@medusajs/framework/types";
import { ContainerRegistrationKeys } from "@medusajs/framework/utils";
import { z } from "@medusajs/framework/zod";
import { visitCustomerEmail, visitStoreEmail } from "./emails";
import { EMAIL, extras, isDuplicate } from "./extras";
import { invalid, line, optional, text } from "./fields";
import { integration } from "./integrations";
import { CONTACT, menus } from "./menus";
import { emailsOn, sendEmail, shopEmail } from "./send-email";

/* Store visits and video calls. Every time is worked out on Indian time from the opening hours of the shop. */
const DAY = 86_400_000, MIN = 60_000, IST = 5.5 * 3_600_000;
export type VisitKind = "store" | "video";
type Rules = { kinds: VisitKind[]; minutes: number; each: number; notice: number; days: number; closed: string[] };
/** How booking works now, or null when it is switched off. */
export async function visitRules(): Promise<Rules | null> {
  const v = await integration("visits"); if (!v) return null;
  return { kinds: v.kinds.startsWith("Store visit only") ? ["store"] : v.kinds.startsWith("Video") ? ["video"] : ["store", "video"], minutes: Number(v.minutes), each: Number(v.each), notice: Number(v.notice), days: Number(v.days), closed: (v.closed ?? "").split(",").map((x) => x.trim()).filter(Boolean) };
}
const contact = async (c: MedusaContainer) => ((await menus(c).listSiteMenus({ key: "contact" }, { take: 1 }))[0]?.settings ?? CONTACT) as typeof CONTACT;
const dayOf = (t: number) => new Date(t + IST).toISOString().slice(0, 10), at = (day: string, time: string) => +new Date(`${day}T${time}:00+05:30`);

/** Every time that can still be booked, day by day. Days without a free time are left out. */
export async function openTimes(c: MedusaContainer, r: Rules): Promise<{ day: string; times: string[] }[]> {
  const { hours } = await contact(c), now = Date.now(), from = now + r.notice * 60 * MIN, taken = new Map<number, number>();
  for (const v of await extras(c).listVisits({ status: "booked", starts_at: { $gte: new Date(now - DAY), $lte: new Date(now + (r.days + 2) * DAY) } } as never, { take: 5000, select: ["starts_at", "minutes"] })) {
    // A longer visit from before a change of settings blocks every time it reaches into.
    const a = +new Date(v.starts_at), z = a + v.minutes * MIN; for (let t = a - 60 * MIN; t < z; t += 5 * MIN) if (t + r.minutes * MIN > a) taken.set(t, (taken.get(t) ?? 0) + 1);
  }
  const out: { day: string; times: string[] }[] = [];
  for (let i = 0; i <= r.days; i++) {
    const day = dayOf(now + i * DAY), week = new Date(`${day}T00:00:00Z`).getUTCDay(), open = week === 0 ? hours.sunday : week === 6 ? hours.saturday : hours.weekdays; if (!open || r.closed.includes(day)) continue;
    const times: string[] = [], end = at(day, open[1]);
    for (let t = at(day, open[0]); t + r.minutes * MIN <= end; t += r.minutes * MIN) if (t >= from && (taken.get(t) ?? 0) < r.each) times.push(new Date(t).toISOString());
    if (times.length) out.push({ day, times });
  }
  return out;
}
export const VisitBody = z.object({
  kind: z.enum(["store", "video"], { message: "Choose a store visit or a video call." }), at: z.string({ message: "Choose a time." }).max(40), name: line("your name", 80), phone: z.string({ message: "Enter a 10-digit mobile number." }).regex(/^[6-9]\d{9}$/, "Enter a 10-digit mobile number."),
  email: optional(z.string().toLowerCase().max(200).regex(EMAIL, "Enter a valid email address.")), product: optional(z.string().max(200)), note: text("the note", 500), /** Hidden from people. Only robots fill it in. */ website: z.string().max(200).optional(),
});
type Visit = { id: string; status: string; kind: string; starts_at: Date | string; minutes: number; name: string; phone: string; email: string | null; product_title: string | null; product_handle: string | null; note: string | null };
const facts = async (c: MedusaContainer, v: Visit) => { const d = await contact(c); return { id: v.id, kind: v.kind as VisitKind, starts_at: v.starts_at, minutes: v.minutes, name: v.name, phone: v.phone, email: v.email, product: v.product_title, note: v.note, address: [d.address[0], d.landmark, ...d.address.slice(1)].filter(Boolean), map: d.map }; };
async function tell(c: MedusaContainer, v: Visit, what: "booked" | "cancelled" | "soon", by = "") {
  if (!(await emailsOn())) return;
  const x = await facts(c, v);
  if (v.email) await sendEmail(c, { to: v.email, template: `visit-${what}`, key: `visit-${what}-${v.id}`, resource: v.id, email: visitCustomerEmail(what, x, by === "shop") });
  if (what !== "soon" && by !== "shop") await sendEmail(c, { to: await shopEmail(), replyTo: v.email ?? undefined, template: `visit-${what}-store`, key: `visit-${what}-store-${v.id}`, resource: v.id, email: visitStoreEmail(what, x) });
}
export async function book(c: MedusaContainer, b: z.output<typeof VisitBody>) {
  const r = await visitRules(); if (!r) throw invalid("Bookings are closed right now. Please message us on WhatsApp.");
  if (!r.kinds.includes(b.kind)) throw invalid("Choose a store visit or a video call.");
  const s = extras(c), gone = () => invalid("That time has just been taken. Please choose another one."), t = +new Date(b.at), day = Number.isNaN(t) ? "" : dayOf(t);
  if (!(await openTimes(c, r)).find((d) => d.day === day)?.times.includes(new Date(t).toISOString())) throw gone();
  const [, mine] = await s.listAndCountVisits({ phone: b.phone, status: "booked", starts_at: { $gt: new Date() } } as never, { take: 1 }); if (mine >= 3) throw invalid("You already have three bookings. Cancel one first, or message us on WhatsApp.");
  const { data: [p] } = b.product ? await c.resolve(ContainerRegistrationKeys.QUERY).graph({ entity: "product", fields: ["title", "handle"], filters: { handle: b.product, status: "published" } }) : { data: [] as { title: string; handle: string }[] };
  for (let n = 0; n < r.each; n++) {
    try {
      const v = await s.createVisits({ kind: b.kind, starts_at: new Date(t), minutes: r.minutes, seat: `${new Date(t).toISOString()}|${n}`, name: b.name, phone: b.phone, email: b.email, product_title: p?.title ?? null, product_handle: p?.handle ?? null, note: b.note || null });
      await tell(c, v, "booked"); return v.id;
    } catch (e) { if (!isDuplicate(e)) throw e; }
  }
  throw gone();
}
/** What the customer sees on the page of a booking. */
export async function visitFor(c: MedusaContainer, id: string) {
  const [v] = await extras(c).listVisits({ id }, { take: 1 }); if (!v) throw invalid("We cannot find that booking.");
  const { phone: _, email, ...x } = await facts(c, v); return { ...x, handle: v.product_handle, status: v.status, email: !!email && (await emailsOn()) };
}
export async function cancelVisit(c: MedusaContainer, id: string, by: "customer" | "shop") {
  const s = extras(c), [v] = await s.listVisits({ id }, { take: 1 }); if (!v) throw invalid("We cannot find that booking.");
  if (v.status !== "booked") return; if (by === "customer" && +new Date(v.starts_at) < Date.now()) throw invalid("This booking has already started.");
  await s.updateVisits({ id, status: "cancelled", seat: null, cancelled_by: by }); await tell(c, v, "cancelled", by);
}
/** One reminder, on the day before or a few hours ahead. Someone who booked only just now needs none. */
export async function remindVisits(c: MedusaContainer) {
  const s = extras(c), now = Date.now(), hour = new Date(now + IST).getUTCHours(); if (hour < 8 || hour > 20 || !(await emailsOn())) return;
  for (const v of await s.listVisits({ status: "booked", reminded: false, created_at: { $lt: new Date(now - 6 * 60 * MIN) }, starts_at: { $gt: new Date(now + 30 * MIN), $lt: new Date(now + DAY) } } as never, { take: 200 })) {
    await s.updateVisits({ id: v.id, reminded: true }); await tell(c, v, "soon");
  }
}
