import { createHmac, timingSafeEqual } from "crypto";
import type { MedusaContainer } from "@medusajs/framework/types";
import { EXTRAS } from "../modules/extras";
import type ExtrasService from "../modules/extras/service";

export const extras = (c: MedusaContainer) => c.resolve<ExtrasService>(EXTRAS);
/** Proves that a link in an email came from us, without storing anything. */
export const sign = (what: string, id: string) => createHmac("sha256", process.env.JWT_SECRET!).update(`${what}:${id}`).digest("base64url").slice(0, 32);
export const signed = (what: string, id: string, key: unknown) => { const a = Buffer.from(sign(what, id)), b = Buffer.from(String(key ?? "")); return a.length === b.length && timingSafeEqual(a, b); };
export const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;
export const emailOf = (v: unknown) => { const e = String(v ?? "").trim().toLowerCase(); return e.length <= 200 && EMAIL.test(e) ? e : null; };
export const page = (q: Record<string, unknown>) => ({ take: 20, skip: Math.max(0, Math.floor(Number(q.offset)) || 0) });
export const isDuplicate = (e: unknown) => /already exists|unique/i.test((e as Error).message ?? "");
