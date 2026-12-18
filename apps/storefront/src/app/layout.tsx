import type { Metadata } from "next";
import { Archivo } from "next/font/google";
import { Chat } from "@/components/chat";
import { DetailsProvider } from "@/components/details";
import { Footer } from "@/components/footer";
import { CompareBar } from "@/components/compare";
import { Header } from "@/components/header";
import { ShopProvider } from "@/components/shop";
import { Tracking } from "@/components/tracking";
import { getCatalogue } from "@/lib/catalogue";
import { isHidden } from "@/lib/hidden";
import { getDetails, getFavicon, getMenus, getThemeCss } from "@/lib/menus";
import "./site.css";
import "./next.css";

const archivo = Archivo({ subsets: ["latin"], weight: ["400", "500", "600", "700"], variable: "--archivo", display: "swap" });
const base: Metadata = {
  metadataBase: new URL(process.env.NEXT_PUBLIC_SITE_URL!),
  title: { default: "HDMI, USB-C and AV accessories | Etzin", template: "%s | Etzin" },
  description: "HDMI, USB-C, audio, KVM and storage accessories from Etzin.",
};
export const revalidate = 60;
/** Every page says "noindex" while the shop is hidden from search engines. */
export async function generateMetadata(): Promise<Metadata> {
  const [hidden, icon] = await Promise.all([isHidden(), getFavicon()]);
  return { ...base, ...(hidden ? { robots: { index: false, follow: false } } : {}), ...(icon ? { icons: { icon, apple: icon } } : {}) };
}

export default async function Layout({ children }: { children: React.ReactNode }) {
  const { header, footer, cats } = await getMenus(await getCatalogue()), details = await getDetails(), theme = await getThemeCss();
  return (
    <html lang="en" className={archivo.variable}>
      {/* Colours chosen in the admin. Every value was checked to be a plain colour code. */}
      {theme && <head><style id="theme" dangerouslySetInnerHTML={{ __html: theme }} /></head>}
      <body>
        <a className="skip" href="#main">Skip to content</a>
        <DetailsProvider value={details}><ShopProvider><Header cats={cats} menus={header} /><main id="main" tabIndex={-1}>{children}</main><Footer menus={footer} details={details} /><Chat /><CompareBar /><Tracking /></ShopProvider></DetailsProvider>
      </body>
    </html>
  );
}
