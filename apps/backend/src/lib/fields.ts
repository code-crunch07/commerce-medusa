import type { MedusaContainer } from "@medusajs/framework/types";
import { ContainerRegistrationKeys, MedusaError } from "@medusajs/framework/utils";
import { z } from "@medusajs/framework/zod";

/** Checks shared by the slides and homepage pages of the admin. Messages are shown to the shop as they are. */
export const invalid = (m: string) => new MedusaError(MedusaError.Types.INVALID_DATA, m);
const tidy = (s: string) => s.trim().replace(/\s+/g, " ");
export const line = (name: string, max: number) => z.string({ message: `Add ${name}.` }).transform(tidy).pipe(z.string().min(1, `Add ${name}.`).max(max, `Keep ${name} to ${max} characters.`));
export const words = (name: string, max: number) => z.string().default("").transform(tidy).pipe(z.string().max(max, `Keep ${name} to ${max} characters.`));
/** Longer text that keeps its line breaks. */
export const text = (name: string, max: number) => z.string().default("").transform((s) => s.replace(/\r\n?/g, "\n").replace(/[^\S\n]+/g, " ").replace(/ ?\n ?/g, "\n").replace(/\n{3,}/g, "\n\n").trim()).pipe(z.string().max(max, `Keep ${name} to ${max} characters.`));
export const optional = <T extends z.ZodTypeAny>(t: T) => z.preprocess((v) => (typeof v === "string" ? v.trim() || null : v ?? null), t.nullable());
export const photo = optional(z.string().max(1000).regex(/^https?:\/\/[^\s"'<>]+$/, "Upload the photo again."));
export const link = optional(z.string().max(500).regex(/^(\/(?![/\\])|https:\/\/)[^\s"'<>\\]*$/, "The link must start with / or https://"));
export function read<T extends z.ZodTypeAny>(schema: T, body: unknown): z.output<T> {
  const r = schema.safeParse(body);
  if (!r.success) throw invalid([...new Set(r.error.issues.map((i) => i.message))].join(" "));
  return r.data;
}

type Info = { id: string; title: string; thumbnail: string | null; status: string; external_id: string | null };
export async function productInfo(c: MedusaContainer, ids: string[]) {
  if (!ids.length) return new Map<string, Info>();
  const { data } = await c.resolve(ContainerRegistrationKeys.QUERY).graph({ entity: "product", fields: ["id", "title", "thumbnail", "status", "external_id"], filters: { id: ids } });
  return new Map((data as Info[]).map((p) => [p.id, p]));
}
/** The website shows "Photo coming soon" for products without our own photo. */
export const hasPhoto = (p: Info) => !!p.thumbnail && (!p.external_id || /\/static\/|^https:\/\/images\.unsplash\.com\//.test(p.thumbnail));
