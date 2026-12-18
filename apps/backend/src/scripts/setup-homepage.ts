import type { ExecArgs } from "@medusajs/framework/types";
import { ContainerRegistrationKeys } from "@medusajs/framework/utils";
import { homepage } from "../lib/homepage";

/** Adds the first homepage sections. Does nothing if any section already exists. */
export default async function setupHomepage({ container }: ExecArgs) {
  const log = container.resolve(ContainerRegistrationKeys.LOGGER), service = homepage(container);
  if ((await service.listHomeSections({}, { take: 1, withDeleted: true })).length) return log.info("Homepage sections already exist. Nothing changed.");
  const { data } = await container.resolve(ContainerRegistrationKeys.QUERY).graph({ entity: "product", fields: ["id", "external_id"], filters: { external_id: ["b684b9f8", "a541a070", "b684c750", "b684bfa7"] } });
  const pid = new Map(data.map((p) => [p.external_id, p.id]));
  const banner = (title: string, text: string, button: string, category: string, sub: string, photo: string, tone = "grey") => ({ kind: "link", title, text, tone, button, link: `/categories/${category}?${new URLSearchParams({ sub })}`, product_id: pid.get(photo) ?? null, image_url: null, code: null });
  const list: [string, string, string, Record<string, unknown>][] = [
    ["trust", "", "", { items: [{ title: "Free shipping", text: "On orders above ₹499" }, { title: "7-day returns", text: "Refund or replacement" }, { title: "GST invoice", text: "For business orders" }, { title: "Secure payment", text: "UPI, cards, net banking" }] }],
    ["categories", "Shop by category", "", {}],
    ["popular", "Popular products", "", {}],
    ["banners", "", "", { banners: [
      { kind: "code", title: "10% off your order", text: "Enter this code in your cart.", tone: "grey", button: "", link: null, product_id: null, image_url: null, code: "SAVE10" },
      banner("Present without a long cable", "Wireless HDMI kits for meeting rooms, classrooms and home projectors.", "See wireless kits", "hdmi-display", "Wireless HDMI Kits", "b684b9f8"),
      banner("Get your laptop ports back", "Add HDMI, USB and card slots through one USB-C port.", "See USB-C hubs", "usb-c-hubs-converters", "USB-C Hubs & Docks", "a541a070", "cream"),
    ] }],
    ["finder", "Find the right adapter", "Pick your two ports and we will show what connects them.", {}],
    ["savings", "Biggest savings right now", "Sorted by how many rupees you save.", { product_ids: [] }],
    ["ranges", "Browse the range", "", {}],
    ["small", "Small fixes under ₹499", "", {}],
    ["setups", "What are you setting up?", "Pick a room or project to see everything that fits.", {}],
    ["banners", "", "", { banners: [
      banner("Keep your old speakers with a new TV", "A digital to analogue converter connects optical TV sound to RCA speakers.", "See audio converters", "audio-home-theatre", "DACs & 5.1 Decoders", "b684c750", "cream"),
      banner("Turn a spare drive into portable storage", "Put an old SSD or hard disk in an enclosure and plug it in by USB.", "See enclosures", "storage-drives", "SSD & HDD Enclosures", "b684bfa7"),
    ] }],
    ["pro", "Pro AV for offices and studios", "KVM switches, HDMI matrix units and video wall controllers, with GST invoices for input tax credit.", { product_ids: [] }],
    ["recent", "Recently viewed", "", {}],
    ["guides", "Not sure what to buy?", "", {}],
  ];
  await service.createHomeSections(list.map(([type, title, text, settings], position) => ({ type, title, text, settings, position, visible: true })));
  log.info(`Added ${list.length} homepage sections.`);
}
