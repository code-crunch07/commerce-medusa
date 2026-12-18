import type { MetadataRoute } from "next";
/** Hidden from search engines until ALLOW_INDEXING=true is set at launch. */
export default function robots(): MetadataRoute.Robots {
  const live = process.env.ALLOW_INDEXING === "true";
  return { rules: { userAgent: "*", ...(live ? { allow: "/", disallow: ["/api/", "/checkout", "/account", "/reset-password"] } : { disallow: "/" }) }, sitemap: live ? `${process.env.NEXT_PUBLIC_SITE_URL}/sitemap.xml` : undefined };
}
