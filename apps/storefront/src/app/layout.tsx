import type { Metadata } from "next";
import { Archivo, Bodoni_Moda, Cormorant_Garamond, DM_Sans, Figtree, Lora, Nunito, Plus_Jakarta_Sans, Poppins, Syne } from "next/font/google";
import { Chat } from "@/components/chat";
import { DetailsProvider } from "@/components/details";
import { Footer } from "@/components/footer";
import { CompareBar } from "@/components/compare";
import { DemoBar } from "@/components/demo-bar";
import { DesignBase } from "@/components/design-base";
import { DesignPanel } from "@/components/design-panel";
import { ShopProvider } from "@/components/shop";
import { StyleFooter } from "@/components/style/footer";
import { ShopHeader } from "@/components/style/header";
import { Tracking } from "@/components/tracking";
import { byStyle } from "@/lib/by-style";
import { getCatalogue } from "@/lib/catalogue";
import { boot, demoShops, isDemo, marks } from "@/lib/design";
import { kindOf } from "@/lib/details";
import { getSections, sectionName } from "@/lib/homepage";
import { isHidden } from "@/lib/hidden";
import { getDesign, getDetails, getFavicon, getMenus, getThemeCss } from "@/lib/menus";
import "./site.css";
import "./next.css";
import "./design.css";
import "./style-base.css";
import "./style-jewel.css";
import "./style-fashion.css";
import "./style-options.css";

const archivo = Archivo({ subsets: ["latin"], weight: ["400", "500", "600", "700"], variable: "--archivo", display: "swap" });
// Heading fonts that can be chosen under Design. Not preloaded: a browser fetches one only when it is chosen.
const elegant = Cormorant_Garamond({ subsets: ["latin"], weight: "600", variable: "--f-elegant", display: "swap", preload: false });
const friendly = Nunito({ subsets: ["latin"], weight: ["600", "700"], variable: "--f-friendly", display: "swap", preload: false });
const bold = Syne({ subsets: ["latin"], weight: ["600", "700"], variable: "--f-bold", display: "swap", preload: false });
// Text fonts, fetched the same way.
const poppins = Poppins({ subsets: ["latin"], weight: ["400", "500", "600", "700"], variable: "--f-poppins", display: "swap", preload: false });
const dm = DM_Sans({ subsets: ["latin"], variable: "--f-dm", display: "swap", preload: false });
const jakarta = Plus_Jakarta_Sans({ subsets: ["latin"], variable: "--f-jakarta", display: "swap", preload: false });
const lora = Lora({ subsets: ["latin"], variable: "--f-lora", display: "swap", preload: false });
// The Jewellery and Fashion designs bring their own fonts.
const bodoni = Bodoni_Moda({ subsets: ["latin"], axes: ["opsz"], variable: "--f-bodoni", display: "swap", preload: false });
const figtree = Figtree({ subsets: ["latin"], variable: "--f-figtree", display: "swap", preload: false });
const wide = Archivo({ subsets: ["latin"], axes: ["wdth"], variable: "--f-wide", display: "swap", preload: false });
const base: Metadata = {
  metadataBase: new URL(process.env.NEXT_PUBLIC_SITE_URL!),
};
export const revalidate = 60;
/** Every page says "noindex" while the shop is hidden from search engines. */
export async function generateMetadata(): Promise<Metadata> {
  const [hidden, icon, d] = await Promise.all([isHidden(), getFavicon(), getDetails()]), kind = kindOf(d);
  return { ...base, title: { default: `${kind.title} | ${d.name}`, template: `%s | ${d.name}` }, description: `${kind.about} from ${d.name}.`, ...(hidden ? { robots: { index: false, follow: false } } : {}), ...(icon ? { icons: { icon, apple: icon } } : {}) };
}

export default async function Layout({ children }: { children: React.ReactNode }) {
  const catalogue = await getCatalogue(), demo = isDemo(), shops = demoShops();
  const { header, footer, cats } = await getMenus(catalogue), details = await getDetails(), theme = await getThemeCss(), design = await getDesign(), sections = demo ? (await getSections()).map((s) => ({ key: s.key, name: sectionName(s), visible: true })) : [];
  const foot = await byStyle({ classic: () => <Footer menus={footer} details={details} />, jewel: () => <StyleFooter s="jewel" menus={footer} details={details} />, fashion: () => <StyleFooter s="fashion" menus={footer} details={details} /> });
  return (
    <html lang="en" className={[archivo, elegant, friendly, bold, poppins, dm, jakarta, lora, bodoni, figtree, wide].map((f) => f.variable).join(" ")} {...marks(design)} data-shop={details.type === "electronics" ? undefined : details.type} style={design.set === "brand" || design.xset === "brand" ? { "--brand": design.brand } as React.CSSProperties : undefined} suppressHydrationWarning={demo}>
      {/* Colours chosen in the admin. Every value was checked to be a plain colour code. */}
      {(theme || demo) && <head>{theme && <style id="theme" dangerouslySetInnerHTML={{ __html: theme }} />}{demo && <script dangerouslySetInnerHTML={{ __html: boot(design) }} />}</head>}
      <body>
        <a className="skip" href="#main">Skip to content</a>
        <DesignBase base={design} admin={new URL(process.env.NEXT_PUBLIC_MEDUSA_URL!).origin}><DetailsProvider value={details}><ShopProvider>{shops.length > 0 && <DemoBar shops={shops} />}<ShopHeader cats={cats} menus={header} /><main id="main" tabIndex={-1}>{children}</main>{foot}<Chat /><CompareBar /><Tracking />{demo && <DesignPanel shops={shops} sections={sections} sample={`/products/${(catalogue.products.find((p) => p.images.length > 3 && !p.soldOut) ?? catalogue.products[0])?.handle ?? ""}`} />}</ShopProvider></DetailsProvider></DesignBase>
      </body>
    </html>
  );
}
