import type { MetadataRoute } from "next";
import { isHidden } from "@/lib/hidden";
export const revalidate = 60;
/** Search engines are kept out while "Hide from search engines" is on in the admin. */
export default async function robots(): Promise<MetadataRoute.Robots> {
  if (await isHidden()) return { rules: { userAgent: "*", disallow: "/" } };
  return { rules: { userAgent: "*", allow: "/", disallow: ["/api/", "/checkout", "/account", "/reset-password"] }, sitemap: `${process.env.NEXT_PUBLIC_SITE_URL}/sitemap.xml` };
}
