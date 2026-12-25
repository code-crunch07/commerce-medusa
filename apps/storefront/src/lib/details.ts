import { KINDS, type KindName } from "./kind";
/** Contact details and the offer code, set under "Contact and offer" in the admin. */
export type Span = [string, string] | null;
export type Details = {
  /** The shop's name, and what it sells. */ name: string; type: KindName;
  whatsapp: string; phone: string; email: string; address: string[]; landmark: string; map: string | null;
  hours: Record<"weekdays" | "saturday" | "sunday", Span>; social: Record<"instagram" | "youtube" | "facebook", string | null>;
  offer: { code: string; text: string } | null;
  /** Customers can design their own ring. Switched on under Integrations in the admin, for jewellery shops. */ ring: boolean; /** Store visits and video calls can be booked */ visits: boolean; /** Gift cards are for sale */ cards: boolean; /** The shopping helper is on: its first message */ helper: string | null;
  /** Set under Settings, Delivery in the admin. Free above this order total; null when nothing is free. */
  delivery: { charge: number | null; free_over: number | null };
};
export const waLink = (d: Details, text?: string) => `https://wa.me/${d.whatsapp.replace(/\D/g, "")}${text ? `?text=${encodeURIComponent(text)}` : ""}`;
export const kindOf = (d: Details) => KINDS[d.type] ?? KINDS.electronics;
export const telLink = (d: Details) => `tel:+${d.phone.replace(/\D/g, "")}`;
const time = (t: string) => { const [h, m] = t.split(":").map(Number); return `${h % 12 || 12}${m ? `:${String(m).padStart(2, "0")}` : ""} ${h < 12 ? "am" : "pm"}`; };
export const span = (s: Span) => (s ? `${time(s[0])} to ${time(s[1])}` : "Closed");
/** "Mon to Fri 9:30 am to 6 pm, Sat 10 am to 4 pm": only the days you are open. */
export const hoursLine = ({ hours: h }: Details) => ([["Mon to Fri", h.weekdays], ["Sat", h.saturday], ["Sun", h.sunday]] as [string, Span][]).filter(([, s]) => s).map(([d, s]) => `${d} ${span(s)}`).join(", ");
