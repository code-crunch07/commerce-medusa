import "server-only";
import type { Slide } from "@/components/home-parts";
import { sellable, store, toCard } from "./catalogue";
import type { Product } from "./types";

type Row = { id: string; kind: "product" | "image" | "deals" | "banner"; mobile_image_url?: string | null; overlay?: "none" | "left" | "center"; ink?: "dark" | "light"; label: string; title: string; text: string; points: string[]; tone: "grey" | "cream"; product_id: string | null; image_url: string | null; link: string | null; button: string };
export const getSlides = async () => (await store<{ slides: Row[] }>("/store/slides", 20)).slides;
/** The products chosen for slides, so the rows below do not repeat them. */
export const slideProducts = (rows: Row[], P: Product[]) => rows.flatMap((r) => P.find((p) => p.pid === r.product_id) ?? []);

/** Turns the slides from the admin into what the slider shows. Slides that cannot be shown today are left out. */
export function toSlides(rows: Row[], P: Product[], deals: Product[], count: number): Slide[] {
  return rows.flatMap((r): Slide[] => {
    const base = { id: r.id, label: r.label, tone: r.tone === "cream" ? "y" : "", title: r.title.replace("{count}", String(count)), text: r.text, points: r.points, link: r.button };
    if (r.kind === "deals") return deals.length < 3 || !r.link ? [] : [{ ...base, href: r.link, images: deals.slice(0, 3).map((p) => ({ src: p.image, alt: p.name })) }];
    if (r.kind === "banner") return r.image_url && r.link ? [{ ...base, href: r.link, images: [{ src: r.image_url, alt: r.title }], banner: { mobile: r.mobile_image_url ?? null, overlay: r.overlay ?? "none", ink: r.ink ?? "dark" } }] : [];
    if (r.kind === "image") return r.image_url && r.link ? [{ ...base, href: r.link, images: [{ src: r.image_url, alt: "" }] }] : [];
    const p = P.find((x) => x.pid === r.product_id);
    return p && (r.image_url ? !p.soldOut : sellable(p)) ? [{ ...base, href: `/products/${p.handle}`, images: [{ src: r.image_url ?? p.image, alt: p.name }], p: toCard(p) }] : [];
  });
}
