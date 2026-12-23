import type { MedusaContainer } from "@medusajs/framework/types";
import { ContainerRegistrationKeys, Modules } from "@medusajs/framework/utils";
import { type Email, NAME, PHONE, WHATSAPP } from "./emails";
import { integration } from "./integrations";
import { CONTACT, getShop, menus } from "./menus";

/** Emails are on once Brevo is connected under Integrations in the admin. */
export const emailsOn = async () => !!(await integration("brevo"));
/** Where the shop itself gets its alerts. */
export async function shopEmail() { const v = await integration("brevo"); return v?.alerts_to || v?.reply_to || v?.from; }

/**
 * Sends one email. `key` makes sure the same email never goes out twice.
 * A failure is logged, returns false and goes no further: an email must never break an order.
 */
export async function sendEmail(container: MedusaContainer, m: { to?: string | null; template: string; key?: string; resource?: string; replyTo?: string; email: Email }): Promise<boolean> {
  const logger = container.resolve(ContainerRegistrationKeys.LOGGER), what = `"${m.template}" email${m.resource ? ` for ${m.resource}` : ""}`;
  if (!m.to) { logger.warn(`Not sent, no address: ${what}`); return false; }
  try {
    const [saved] = await menus(container).listSiteMenus({ key: "contact" }, { take: 1 }), shop = (saved?.settings ?? CONTACT) as typeof CONTACT, { name } = await getShop(container);
    const fill = (s: string, html = false) => s.replaceAll(NAME, () => (html ? name.replace(/&/g, "&amp;") : name)).replaceAll(PHONE, shop.phone).replaceAll(WHATSAPP, `https://wa.me/${shop.whatsapp.replace(/\D/g, "")}`);
    const made = await container.resolve(Modules.NOTIFICATION).createNotifications({ to: m.to, channel: "email", template: m.template, idempotency_key: m.key, resource_id: m.resource, content: { ...m.email, subject: fill(m.email.subject), html: fill(m.email.html, true), text: fill(m.email.text) }, provider_data: { shop: name, ...(m.replyTo ? { reply_to: m.replyTo } : {}) } });
    logger.info(`${made ? "Sent" : "Already sent before"}: ${what}`);
    return true;
  } catch (e) { logger.error(`EMAIL NOT SENT: ${what}. ${(e as Error).message}`); return false; }
}
