import type { MedusaContainer } from "@medusajs/framework/types";
import { reviewRequestEmail, storeUrl } from "../lib/emails";
import { extras, isDuplicate, sign } from "../lib/extras";
import { integration } from "../lib/integrations";
import { emailsOn, sendEmail } from "../lib/send-email";
import { deliveredOn, isTest, listOrders } from "../lib/shop-orders";
import { orderToReview } from "../lib/shop-reviews";

const DAY = 86_400_000, LATE = 14;
/** Asks once for a review, some days after delivery and only in the daytime. */
export default async function reviewRequests(container: MedusaContainer) {
  const v = await integration("review_request"), hour = new Date(Date.now() + 5.5 * 3_600_000).getUTCHours();
  if (!v || !(await emailsOn()) || hour < 10 || hour >= 20) return;
  const s = extras(container), now = Date.now(), days = Number(v.days), { rows } = await listOrders(container, ["id", "display_id", "email", "status", "fulfillment_status", "fulfillments.delivered_at", "fulfillments.canceled_at", "payment_collections.payments.provider_id"], { created_at: { $gte: new Date(now - 120 * DAY) } }, 5000);
  for (const o of rows) {
    const at = deliveredOn(o), email = String(o.email ?? "").toLowerCase();
    // Orders delivered long ago are left alone, for example when emails were only just switched on.
    if (!at || !email || o.status === "canceled" || isTest(o) || at > now - days * DAY || at < now - (days + LATE) * DAY) continue;
    const any = async (f: object) => (await s.listReviewRequests(f as never, { take: 1 })).length > 0;
    if ((await any({ order_id: o.id })) || (await any({ email, stopped: true })) || (await any({ email, created_at: { $gt: new Date(now - 30 * DAY) } })) || (await s.listReturnRequests({ order_id: o.id }, { take: 1 })).length) continue;
    const key = sign("review", o.id), x = await orderToReview(container, o.id, key).catch(() => null), items = x?.products.filter((p) => !p.done) ?? [];
    if (!x || !items.length) continue;
    // Saved first: a second email is worse than a missed one.
    let r; try { r = await s.createReviewRequests({ order_id: o.id, email }); } catch (e) { if (isDuplicate(e)) continue; throw e; }
    await sendEmail(container, { to: o.email, template: "review-request", key: `review-request-${o.id}`, resource: o.id, email: reviewRequestEmail({ first: x.first, number: x.number, link: `${storeUrl()}/review#order=${encodeURIComponent(o.id)}&key=${key}`, stop: `${storeUrl()}/newsletter?stop=review&id=${r.id}&key=${sign("review-stop", r.id)}`, items: items.map((p) => ({ name: p.title })) }) });
  }
}
export const config = { name: "review-requests", schedule: "25 * * * *" };
