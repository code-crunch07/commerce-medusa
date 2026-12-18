import type { MetadataRoute } from "next";
import { posts } from "@/lib/blog";
import { getCatalogue } from "@/lib/catalogue";
import { GUIDES, HELP } from "@/lib/format";
export const revalidate = 3600;
export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const { products, categories, collections } = await getCatalogue(), b = process.env.NEXT_PUBLIC_SITE_URL!, blog = await posts();
  return ["", "/products", "/deals", "/new", "/guides", "/help", "/blog", ...blog.map((x) => `/blog/${x.handle}`), ...categories.map((c) => `/categories/${c.handle}`), ...collections.map((c) => `/collections/${c.handle}`), ...products.map((p) => `/products/${p.handle}`), ...Object.keys(GUIDES).map((k) => `/guides/${k}`), ...Object.keys(HELP).map((k) => `/help/${k}`)].map((u) => ({ url: b + u }));
}
