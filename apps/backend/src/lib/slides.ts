import type { MedusaContainer } from "@medusajs/framework/types";
import { z } from "@medusajs/framework/zod";
import { hasPhoto, invalid, line, link, optional, photo, productInfo, read, words } from "./fields";
import { SLIDES } from "../modules/slides";
import type SlidesService from "../modules/slides/service";

export const MAX_SLIDES = 30, MAX_VISIBLE = 8;
export const slides = (c: MedusaContainer) => c.resolve<SlidesService>(SLIDES);
export const today = () => new Date().toLocaleDateString("en-CA", { timeZone: "Asia/Kolkata" });
const day = optional(z.string().refine((d) => /^\d{4}-\d{2}-\d{2}$/.test(d) && !isNaN(+new Date(d)) && new Date(d).toISOString().startsWith(d), "Choose a valid date."));
const Body = z.object({
  kind: z.enum(["product", "image", "deals", "banner"], { message: "Choose what the slide shows." }),
  label: line("a short name", 20), title: line("a headline", 80), button: line("the button text", 24),
  text: words("the text", 160),
  points: z.array(z.string()).default([]).transform((l) => l.map((s) => s.trim().replace(/\s+/g, " ")).filter(Boolean)).pipe(z.array(z.string().max(50, "Keep each short point to 50 characters.")).max(3, "Use up to 3 short points.")),
  tone: z.enum(["grey", "cream"]).default("grey"), visible: z.boolean().default(true),
  product_id: optional(z.string().max(100)),
  image_url: photo, mobile_image_url: photo, link,
  overlay: z.enum(["none", "left", "center"]).default("none"), ink: z.enum(["dark", "light"]).default("dark"),
  starts_on: day, ends_on: day,
}).superRefine((b, c) => {
  const no = (message: string) => c.addIssue({ code: "custom", message });
  if (b.kind === "product" && !b.product_id) no("Choose a product.");
  if ((b.kind === "image" || b.kind === "banner") && !b.image_url) no(b.kind === "banner" ? "Upload the wide picture." : "Upload a photo.");
  if (b.kind !== "product" && !b.link) no("Add the link the button opens.");
  if (b.starts_on && b.ends_on && b.ends_on < b.starts_on) no("The last day must be after the first day.");
});

/** Checks what the admin typed and returns the fields to save. */
export async function readSlide(c: MedusaContainer, body: unknown) {
  const b = read(Body, body);
  if (b.kind === "product") {
    const p = (await productInfo(c, [b.product_id!])).get(b.product_id!);
    if (!p) throw invalid("That product no longer exists. Choose another one.");
    if (!b.image_url && !hasPhoto(p)) throw invalid("This product has no photo on the website yet. Upload one for the slide.");
    b.link = null;
  } else b.product_id = null;
  if (b.kind === "deals") b.image_url = null;
  if (b.kind !== "banner") { b.mobile_image_url = null; b.overlay = "none"; b.ink = "dark"; }
  if (b.kind === "banner") { b.points = []; b.tone = "grey"; if (b.overlay === "none") b.text = ""; }
  return { ...b, points: b.points as unknown as Record<string, unknown> };
}

export async function checkVisible(c: MedusaContainer, except?: string) {
  const on = await slides(c).listHomeSlides({ visible: true }, { take: 100, select: ["id"] });
  if (on.filter((s) => s.id !== except).length >= MAX_VISIBLE) throw invalid(`You can show up to ${MAX_VISIBLE} slides. Hide one first.`);
}
