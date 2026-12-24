import type { FacetKey } from "./kind";
export type Variant = { id: string; price: number; mrp: number; attrs: Record<string, string>; image: string | null; soldOut: boolean;
  /** What the price is made of, and the gold rate behind it, for jewellery that follows the gold rate. */ parts?: [string, number][]; gold?: string };
/** A product offered next to another one, with only the options that can be bought. */
export type Together = { id: string; handle: string; name: string; image: string | null; options: { id: string; label: string; price: number }[]; start: number };
/** Short form of a product: everything a product card needs. Safe to send to the browser. */
export type CardProduct = {
  id: string; pid: string; handle: string; name: string; image: string | null; image2: string | null; badges: string[];
  /** lowest and highest price, MRP of the default variant */
  lo: number; hi: number; mrp: number;
  /** discount when there is one price; best discount across variants */
  off: number; best: number;
  isNew: boolean; soldOut: boolean; options: number; variantId: string;
  /** Jewellery and clothes in sizes: what can be bought in the first colour or metal, as [size, variant]. */ sizes?: [string, string][];
  /** from approved customer reviews */
  rating: { average: number; count: number } | null;
};
export type Product = CardProduct & {
  fullName: string; description: string; category: string; categoryName: string; type: string; typeHandle: string; collection: string | null; brand: string;
  rank: number; trending: boolean; listed: string; tags: string[]; worksWith: string[]; inBox: string[]; specs: [string, string][];
  goesWith: string[]; highlights: string[]; warranty: string; certificate: string; amazon: string; images: string[]; variants: Variant[]; defaultIndex: number;
  /** For filters: the metals, sizes, colours and so on it comes in */ facts: Record<FacetKey, string[]>; /** Rows of the size chart, headings first */ sizeChart: string[][];
  text: string; words: string[];
};
export type Collection = { id: string; handle: string; name: string; description: string };
export type Category = { handle: string; name: string; short: string; description: string };
export type QuoteProduct = { variantId: string; handle: string; name: string; image: string | null; options: { id: string; label: string; price: number }[] };
