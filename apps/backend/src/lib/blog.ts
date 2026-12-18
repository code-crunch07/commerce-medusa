import { z } from "@medusajs/framework/zod";
import { invalid } from "./fields";
import { cleanHtml, plainText } from "./rich";

/** What the admin sends for a post. The body is cleaned before it is saved. */
export const PostBody = z.object({
  title: z.string().trim().min(3, "Give the post a title.").max(120, "Keep the title under 120 characters."),
  handle: z.string().trim().toLowerCase().max(80).regex(/^[a-z0-9]+(-[a-z0-9]+)*$/, "The web address can use only small letters, numbers and dashes.").optional().or(z.literal("")),
  summary: z.string().trim().max(300, "Keep the summary under 300 characters.").default(""),
  cover: z.string().trim().regex(/^https?:\/\/[^\s"'<>]+$/, "Upload the cover picture again.").max(500).nullable().default(null),
  body: z.string().default(""),
  author: z.string().trim().max(60).nullable().default(null),
  published: z.boolean().default(false),
  published_at: z.string().datetime({ offset: true }).nullable().optional(),
});
export const handleOf = (title: string) => title.toLowerCase().normalize("NFKD").replace(/[^\w\s-]/g, "").replace(/[\s_]+/g, "-").replace(/-+/g, "-").replace(/^-|-$/g, "").slice(0, 80) || "post";
/** The fields to save, with the body cleaned and a summary made from it when none was typed. */
export function postFields(b: z.output<typeof PostBody>, was?: { published_at: Date | null }) {
  let body: string; try { body = cleanHtml(b.body); } catch (e) { throw invalid((e as Error).message); }
  const published_at = !b.published ? null : b.published_at ? new Date(b.published_at) : was?.published_at ?? new Date();
  return { title: b.title, summary: b.summary || plainText(body.replace(/<(h[2-4]|figcaption)>[\s\S]*?<\/\1>/g, " ")).slice(0, 200), cover: b.cover, body, author: b.author || null, published_at };
}
/** Reading time in minutes, at 200 words a minute. */
export const minutes = (html: string) => Math.max(1, Math.round(plainText(html).split(" ").length / 200));
