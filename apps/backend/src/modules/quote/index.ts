import { Module } from "@medusajs/framework/utils";
import QuoteService from "./service";

export const QUOTE = "quote";
export type QuoteItem = { variant_id: string; product_id: string; handle: string; title: string; option: string; sku: string; thumbnail: string | null; quantity: number; price: number | null };
export default Module(QUOTE, { service: QuoteService });
