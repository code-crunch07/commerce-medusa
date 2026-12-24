import type { MetadataRoute } from "next";
import { posts } from "@/lib/blog";
import { getCatalogue } from "@/lib/catalogue";
import { guidesOf, HELP } from "@/lib/format";
import { getDetails } from "@/lib/menus";
export const revalidate = 3600;
export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const { products, categories, collections } = await getCatalogue(), details = await getDetails(), b = process.env.NEXT_PUBLIC_SITE_URL!, blog = await posts();
  return ["", "/products", "/deals", "/new", "/guides", "/help", "/blog", ...(details.visits ? ["/visit"] : []), ...(details.cards ? ["/gift-cards"] : []), ...blog.map((x) => `/blog/${x.handle}`), ...categories.map((c) => `/categories/${c.handle}`), ...collections.map((c) => `/collections/${c.handle}`), ...products.map((p) => `/products/${p.handle}`), ...Object.keys(guidesOf(details.type)).map((k) => `/guides/${k}`), ...Object.keys(HELP).map((k) => `/help/${k}`)].map((u) => ({ url: b + u }));
}
