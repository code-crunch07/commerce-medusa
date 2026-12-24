import type { MedusaContainer } from "@medusajs/framework/types";
import { CONTACT } from "../modules/contact";
import type ContactService from "../modules/contact/service";
import { EXTRAS } from "../modules/extras";
import type ExtrasService from "../modules/extras/service";
import { QUOTE } from "../modules/quote";
import type QuoteService from "../modules/quote/service";

/** What is waiting for an answer. Shown on Home and beside the menu links. */
export async function waiting(c: MedusaContainer) {
  const [[, quotes], [, messages], [, reviews], [, returns], [, visits]] = await Promise.all([
    c.resolve<QuoteService>(QUOTE).listAndCountQuoteRequests({ status: "new" } as never, { take: 1, select: ["id"] }),
    c.resolve<ContactService>(CONTACT).listAndCountContactMessages({ status: "open" } as never, { take: 1, select: ["id"] }),
    c.resolve<ExtrasService>(EXTRAS).listAndCountReviews({ status: "pending" } as never, { take: 1, select: ["id"] }),
    c.resolve<ExtrasService>(EXTRAS).listAndCountReturnRequests({ status: "new" } as never, { take: 1, select: ["id"] }),
    c.resolve<ExtrasService>(EXTRAS).listAndCountVisits({ status: "booked", seen: false, starts_at: { $gt: new Date() } } as never, { take: 1, select: ["id"] }),
  ]);
  return { quotes, messages, reviews, returns, visits };
}
