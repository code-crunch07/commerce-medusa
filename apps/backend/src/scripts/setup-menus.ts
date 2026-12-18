import type { ExecArgs } from "@medusajs/framework/types";
import { ContainerRegistrationKeys } from "@medusajs/framework/utils";
import { categoryTypes, CONTACT, menus } from "../lib/menus";

const CATEGORIES: [string, string][] = [["hdmi-display", "HDMI & Display"], ["usb-c-hubs-converters", "USB-C Hubs"], ["cables", "Cables"], ["audio-home-theatre", "Audio"], ["storage-drives", "Storage"], ["kvm-pro-av", "KVM & Pro AV"], ["pc-parts-networking", "PC Parts"], ["microscopes-optics", "Microscopes"], ["capture-digitize", "Capture"], ["everyday-accessories", "Accessories"]];
const l = (...x: [string, string][]) => x.map(([label, url]) => ({ label, url, visible: true }));

/** Adds the first menus. Menus that already exist are left alone. */
export default async function setupMenus({ container }: ExecArgs) {
  const log = container.resolve(ContainerRegistrationKeys.LOGGER), service = menus(container);
  const have = new Set((await service.listSiteMenus({}, { take: 20 })).map((m) => m.key)), names = new Map((await categoryTypes(container)).map((c) => [c.handle, c.name]));
  const cats = CATEGORIES.filter(([h]) => names.has(h)), shop = cats.map(([h]): [string, string] => [names.get(h)!, `/categories/${h}`]);
  const all: Record<string, Record<string, unknown>> = {
    top: { text: "Free shipping above ₹499", offer: "Use code SAVE10 for 10% off", code: "SAVE10", links: l(["Track order", "/track"], ["Business orders", "/business"], ["Help", "/help"], ["WhatsApp us", "/whatsapp"]) },
    contact: CONTACT,
    offer: { visible: true, code: "SAVE10", text: "10% off" },
    main: { links: l(["New", "/new"], ["Guides", "/guides"], ["Deals", "/deals"]) },
    phone: { first: l(["New arrivals", "/new"], ["Deals", "/deals"]), last: l(["Buying guides", "/guides"], ["Track order", "/track"], ["Account", "/account"], ["Business orders", "/business"], ["Contact", "/contact"]) },
    footer: {
      columns: [
        { title: "Shop", links: l(...shop.slice(0, 5), ["All products", "/products"]) },
        { title: "More to explore", links: l(...shop.slice(5), ["Deals", "/deals"]) },
        { title: "Help", links: l(["Track order", "/track"], ["Shipping", "/help/shipping"], ["Returns", "/help/returns"], ["Payments", "/help/payments"], ["Cancellation", "/help/cancellation"], ["Contact", "/contact"], ["All help topics", "/help"]) },
        { title: "Etzin", links: l(["About", "/about"], ["Business orders", "/business"], ["Buying guides", "/guides"], ["Amazon store", "https://www.amazon.in/stores/Etzin/page/D28A8416-652E-4E4D-B75D-2843E9CDD26E"], ["Flipkart", "https://www.flipkart.com/search?q=Etzin"]) },
      ],
      legal: l(["Privacy", "/help/privacy-policy"], ["Terms", "/help/terms-and-conditions"], ["Refunds", "/help/refund-policy"]),
    },
    categories: { items: cats.map(([handle, label], i) => ({ handle, label, bar: i < 6, visible: true, type_order: [], hidden_types: [], product_id: null })) },
  };
  const add = Object.entries(all).filter(([key]) => !have.has(key));
  if (add.length) await service.createSiteMenus(add.map(([key, settings]) => ({ key, settings })));
  // The first version of the top bar had the WhatsApp number typed into its link.
  const [top] = await service.listSiteMenus({ key: "top" }, { take: 1 }), t = top.settings as { links: { url: string }[] };
  if (t.links.some((x) => x.url === "https://wa.me/919920802222")) await service.updateSiteMenus({ id: top.id, settings: { ...t, links: t.links.map((x) => (x.url === "https://wa.me/919920802222" ? { ...x, url: "/whatsapp" } : x)) } });
  log.info(`Added ${add.length} menus.`);
}
