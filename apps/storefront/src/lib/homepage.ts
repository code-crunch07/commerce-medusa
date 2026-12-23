import "server-only";
import { store } from "./catalogue";

/** Homepage sections, set under Homepage in the admin. The backend checks them when they are saved (src/lib/homepage.ts there). */
export type Banner = { kind: "link" | "code"; title: string; text: string; tone: "grey" | "cream"; button: string; link: string | null; product_id: string | null; image_url: string | null; code: string | null };
export type Section = {
  id: string; /** The same in every copy of the shop. */ key: string; type: string; title: string; text: string;
  settings: { items?: { title: string; text: string }[]; product_ids?: string[]; source?: string; category?: string | null; background?: string; button?: string; link?: string | null; banners?: Banner[] };
};
const LABEL: Record<string, string> = { trust: "Promises", banners: "Banners" };
/** What a section is called in the demo panel. */
export const sectionName = (s: Section) => LABEL[s.type] ? [LABEL[s.type], s.settings.banners?.[0]?.title].filter(Boolean).join(": ") : s.title;
export const getSections = async () => (await store<{ sections: Section[] }>("/store/homepage", 20)).sections;
