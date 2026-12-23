import type { ExecArgs } from "@medusajs/framework/types";
import { ContainerRegistrationKeys, MedusaError, Modules, ProductStatus } from "@medusajs/framework/utils";
import { createProductCategoriesWorkflow, createProductsWorkflow, createProductTagsWorkflow, createPromotionsWorkflow, updateSalesChannelsWorkflow, updateStockLocationsWorkflow, updateProductsWorkflow, updateStoresWorkflow } from "@medusajs/medusa/core-flows";
import { CATEGORIES, METALS, PIECES, SIZES } from "../data/jewellery";
import { cleanDesign } from "../lib/design-options";
import { homepage } from "../lib/homepage";
import { menus, readMenu } from "../lib/menus";
import { slides } from "../lib/slides";
import { INTEGRATIONS } from "../modules/integrations";
import type IntegrationsService from "../modules/integrations/service";

const CODE = "SHINE5";
/**
 * Turns a new, empty shop into the sample jewellery shop: npx medusa exec ./src/scripts/setup-jewellery.ts "Shop name"
 * It stops when the shop has other products, so it can never change a shop that is in use. If it was interrupted, run it again: finished parts are left alone.
 */
export default async function setupJewellery({ container, args }: ExecArgs) {
  const log = container.resolve(ContainerRegistrationKeys.LOGGER), query = container.resolve(ContainerRegistrationKeys.QUERY), catalogue = container.resolve(Modules.PRODUCT);
  const name = (args?.join(" ") || "Aarna Jewels").trim(), photo = (file: string) => `${(process.env.BACKEND_URL || "http://localhost:9000").replace(/\/+$/, "")}/static/jewellery/${file}.webp`;
  const { data: before } = await query.graph({ entity: "product", fields: ["id", "external_id"] });
  if (before.some((p) => !p.external_id?.startsWith("JWL-"))) throw new MedusaError(MedusaError.Types.NOT_ALLOWED, "This shop already has its own products. Nothing was changed. Use a new, empty database for a jewellery shop.");
  const shop = await readMenu(container, "shop", { name, type: "jewellery" });

  // Categories, and the kinds of product in each
  const cats = async () => new Map((await catalogue.listProductCategories({}, { select: ["id", "handle"], take: 1000 })).map((c) => [c.handle, c.id]));
  const slug = (c: string, t: string) => `${c}-${t.toLowerCase().replace(/[^a-z]+/g, "-")}`;
  let at = await cats();
  const main = CATEGORIES.flatMap(({ types: _, ...c }, rank) => (at.has(c.handle) ? [] : [{ ...c, rank, is_active: true }]));
  if (main.length) await createProductCategoriesWorkflow(container).run({ input: { product_categories: main } });
  at = await cats();
  const kinds = CATEGORIES.flatMap((c) => c.types.filter((t) => !at.has(slug(c.handle, t))).map((t) => ({ name: t, handle: slug(c.handle, t), is_active: true, parent_category_id: at.get(c.handle)! })));
  if (kinds.length) await createProductCategoriesWorkflow(container).run({ input: { product_categories: kinds } });
  at = await cats();

  // Occasions
  const tags = async () => new Map((await catalogue.listProductTags({}, { take: 1000 })).map((t) => [t.value, t.id]));
  let tag = await tags();
  const more = [...new Set(PIECES.flatMap((p) => p.tags))].filter((t) => !tag.has(t));
  if (more.length) await createProductTagsWorkflow(container).run({ input: { product_tags: more.map((value) => ({ value })) } });
  tag = await tags();

  // Products: every metal has its own photos, and rings and bangles come in sizes
  const { data: [profile] } = await query.graph({ entity: "shipping_profile", fields: ["id"] }), { data: [store] } = await query.graph({ entity: "store", fields: ["id", "default_sales_channel_id"] });
  const have = new Set(before.map((p) => p.external_id)), day = (back: number) => new Date(Date.now() - back * 86_400_000).toISOString().slice(0, 10);
  const add = PIECES.filter((p) => !have.has(`JWL-${p.id}`)).map((p) => {
    const metals = [...p.metals].map((m) => METALS[m]), size = p.sizes && SIZES[p.sizes], face = (m: string) => photo(`${p.id}-${m}`), i = PIECES.indexOf(p);
    const variants = metals.flatMap(([metal, file]) => (size?.values ?? [""]).map((s) => ({ metal, file, s })));
    return {
      external_id: `JWL-${p.id}`, title: p.title, handle: p.id, description: p.text, status: ProductStatus.PUBLISHED, thumbnail: face(metals[0][1]),
      images: [face(metals[0][1]), ...(p.second ? [photo(`${p.id}-${metals[0][1]}-2`)] : []), ...metals.slice(1).map((m) => face(m[1]))].map((url) => ({ url })),
      category_ids: [at.get(p.category)!, at.get(slug(p.category, p.type))!], tag_ids: p.tags.map((t) => tag.get(t)!), shipping_profile_id: profile.id, sales_channels: [{ id: store.default_sales_channel_id! }],
      options: [{ title: "Metal", values: metals.map((m) => m[0]), is_exclusive: true }, ...(size ? [{ title: size.name, values: size.values, is_exclusive: true }] : [])],
      metadata: {
        full_name: p.title, brand: name, badges: [`${p.purity} gold`, ...(p.stone ? [p.stone.replace(", ", " and ")] : [])], highlights: p.points, listed_on: day(p.isNew ? i : 60 + i), in_the_box: [`1 x ${p.title}`, "1 x Jewellery box"],
        jewellery: { metal: "", purity: p.purity, weight: p.weight, stone: p.stone ?? "", stone_weight: p.stoneWeight ?? "", certificate: "" },
        ...(p.rank ? { best_seller_rank: p.rank } : {}), ...(p.trending ? { trending: true } : {}), ...(p.isNew ? { is_new: true } : {}),
      },
      variants: variants.map(({ metal, file, s }, n) => ({
        title: s ? `${metal}, size ${s}` : metal, thumbnail: face(file), options: { Metal: metal, ...(size ? { [size.name]: s } : {}) }, manage_inventory: false, allow_backorder: false, prices: [{ currency_code: "inr", amount: p.price }],
        metadata: { key: `JWL-${p.id}-${n + 1}`, attributes: { Metal: metal, ...(size ? { [size.name]: s } : {}) }, image: face(file), mrp: p.mrp ?? p.price, is_default: n === 0 },
      })),
    };
  });
  for (let i = 0; i < add.length; i += 8) await createProductsWorkflow(container).run({ input: { products: add.slice(i, i + 8) as never } });
  const { data: all } = await query.graph({ entity: "product", fields: ["id", "external_id", "metadata"] }), pid = new Map(all.map((p) => [p.external_id!.slice(4), p.id]));
  if (add.length) await updateProductsWorkflow(container).run({ input: { products: PIECES.filter((p) => p.with).map((p) => ({ id: pid.get(p.id)!, metadata: { ...(all.find((x) => x.id === pid.get(p.id))?.metadata ?? {}), goes_with: p.with!.map((w) => pid.get(w)!) } })) } });
  log.info(`Products added: ${add.length}`);

  // Shop name, GST and the welcome offer
  await updateStoresWorkflow(container).run({ input: { selector: { id: store.id }, update: { name } } });
  await updateSalesChannelsWorkflow(container).run({ input: { selector: { id: store.default_sales_channel_id! }, update: { name: `${name} website` } } });
  // A new shop starts with the Etzin address on its stock location.
  for (const place of await container.resolve(Modules.STOCK_LOCATION).listStockLocations({}, { take: 10, relations: ["address"] })) if (place.address?.address_1?.startsWith("Sahar"))
    await updateStockLocationsWorkflow(container).run({ input: { selector: { id: place.id }, update: { name: "Main shop", address: { address_1: "Your shop address", city: "Mumbai", province: "Maharashtra", postal_code: "400001", country_code: "in" } } } });
  const tax = container.resolve(Modules.TAX);
  // PLACEHOLDER: 3% is the usual GST on jewellery. The shop must confirm its own rates before selling.
  for (const r of await tax.listTaxRates({}, { take: 50 })) if (r.is_default && r.code === "GST18") await tax.updateTaxRates(r.id, { name: "GST", code: "GST3", rate: 3 });
  if (!(await container.resolve(Modules.PROMOTION).listPromotions({ code: CODE })).length)
    await createPromotionsWorkflow(container).run({ input: { promotionsData: [{ code: CODE, type: "standard", status: "active", is_tax_inclusive: true, application_method: { type: "percentage", target_type: "items", allocation: "across", value: 5, currency_code: "inr" } }] } });

  // Menus, contact details, colours and design
  const l = (...x: [string, string][]) => x.map(([label, url]) => ({ label, url, visible: true })), service = menus(container), saved = new Set((await service.listSiteMenus({}, { take: 20 })).map((m) => m.key));
  const cat = CATEGORIES.map((c): [string, string] => [c.name, `/categories/${c.handle}`]), for_ = (t: string): [string, string] => [t, `/products?setup=${t}`];
  const pages: Record<string, unknown> = {
    contact: { whatsapp: "+91 90000 00000", phone: "+91 90000 00000", email: "hello@example.com", address: ["Your shop address", "City and pincode"], landmark: "", map: null, hours: { weekdays: ["11:00", "20:00"], saturday: ["11:00", "20:00"], sunday: null }, social: { instagram: null, youtube: null, facebook: null } },
    offer: { visible: true, code: CODE, text: "5% off" },
    top: { text: "Free shipping above ₹499", offer: `Use code ${CODE} for 5% off`, code: CODE, links: l(["Ring size guide", "/guides/ring-size"], ["Track order", "/track"], ["Help", "/help"], ["WhatsApp us", "/whatsapp"]) },
    main: { links: l(["New", "/new"], ["Guides", "/guides"], ["Deals", "/deals"]) },
    phone: { first: l(["New arrivals", "/new"], ["Deals", "/deals"]), last: l(["Ring size guide", "/guides/ring-size"], ["Track order", "/track"], ["Account", "/account"], ["Custom orders", "/business"], ["Contact", "/contact"]) },
    footer: { columns: [
      { title: "Shop", links: l(...cat, ["All jewellery", "/products"]) },
      { title: "Shop by occasion", links: l(for_("Engagement"), for_("Wedding"), for_("Everyday"), for_("Festive"), for_("Gifts")) },
      { title: "Help", links: l(["Ring size guide", "/guides/ring-size"], ["Gold purity", "/guides/gold-purity"], ["Jewellery care", "/guides/jewellery-care"], ["Track order", "/track"], ["Shipping", "/help/shipping"], ["Returns", "/help/returns"], ["Contact", "/contact"]) },
      { title: "About us", links: l(["Our shop", "/about"], ["Custom orders", "/business"], ["Blog", "/blog"]) },
    ], legal: l(["Privacy", "/help/privacy-policy"], ["Terms", "/help/terms-and-conditions"], ["Refunds", "/help/refund-policy"]) },
    categories: { items: CATEGORIES.map((c) => ({ handle: c.handle, label: c.name, bar: true, visible: true, type_order: c.types, hidden_types: [], product_id: null })) },
    theme: { primary: "#1F4D3A", primary_dark: "#143528", accent: "#D9B45B", tint: "#EFF2EE", heading: "#1F4D3A", button: "#1F4D3A", admin_navy: "#1F4D3A", admin_gold: "#D9B45B" },
    design: cleanDesign({ font: "elegant" }),
  };
  const ready: { key: string; settings: Record<string, unknown> }[] = [];
  for (const [key, body] of Object.entries(pages)) if (!saved.has(key)) ready.push({ key, settings: await readMenu(container, key, body) });
  if (ready.length) await service.createSiteMenus(ready);

  // Slides and homepage
  const pick = (...ids: string[]) => ids.map((id) => pid.get(id)!), home = homepage(container), show = slides(container);
  if (!(await show.listHomeSlides({}, { take: 1, withDeleted: true })).length) {
    const wide = (file: string, label: string, title: string, text: string, button: string, link: string) => ({ kind: "banner" as const, label, title, text, button, link, points: [] as unknown as Record<string, unknown>, tone: "grey" as const, overlay: "left" as const, ink: "dark" as const, image_url: photo(file), mobile_image_url: null, product_id: null, visible: true });
    await show.createHomeSlides([
      wide("hero-ring", "Engagement", "The ring you both keep looking at", "Solitaires, halos and three-stone rings in three colours of gold.", "Shop engagement rings", "/categories/rings?setup=Engagement"),
      wide("hero-necklace", "Mangalsutra", "A mangalsutra for every day", "Black beads, gold and three diamonds, light enough to wear to work.", "See the mangalsutra", "/products/mangalsutra"),
      wide("hero-bangles", "Festive", "Made for the big days", "Kadas, jhumkas and rubies for weddings and festivals.", "Shop festive pieces", "/products?setup=Festive"),
    ].map((s, position) => ({ ...s, position })));
  }
  if (!(await home.listHomeSections({}, { take: 1, withDeleted: true })).length) {
    const card = (title: string, text: string, button: string, link: string, id: string, tone = "grey") => ({ kind: "link", title, text, tone, button, link, product_id: pid.get(id)!, image_url: null, code: null });
    const list: [string, string, string, Record<string, unknown>][] = [
      ["trust", "", "", { items: [{ title: "Free shipping", text: "On orders above ₹499" }, { title: "7-day returns", text: "Refund or replacement" }, { title: "GST invoice", text: "Add your GSTIN at checkout" }, { title: "Secure payment", text: "UPI, cards, net banking" }] }],
      ["categories", "Shop by category", "", {}],
      ["popular", "Most loved pieces", "", {}],
      ["setups", "Shop by occasion", "From the everyday to the once in a lifetime.", {}],
      ["banners", "", "", { banners: [
        { kind: "code", title: "5% off your first piece", text: "Enter this code in your cart.", tone: "grey", button: "", link: null, product_id: null, image_url: null, code: CODE },
        card("Not sure of your ring size?", "Measure a ring you already own and find your size in a minute.", "Find my size", "/guides/ring-size", "plain-band"),
        card("Pearls, the easy way to dress up", "Strands, drops and cuffs that go with everything.", "Shop pearls", "/search?q=pearl", "pearl-drops", "cream"),
      ] }],
      ["products", "Rings with colour", "Rubies and emeralds beside diamonds and gold.", { source: "picked", category: null, product_ids: pick("ruby-trilogy-ring", "emerald-ring", "sapphire-pendant", "ruby-jhumka", "ruby-kada"), background: "white", button: "Shop rings", link: "/categories/rings" }],
      ["small", "Lovely things under ₹15,000", "", {}],
      ["savings", "On offer now", "Sorted by how many rupees you save.", { product_ids: [] }],
      ["ranges", "Browse the collections", "", {}],
      ["guides", "Good to know before you buy", "", {}],
      ["recent", "Recently viewed", "", {}],
    ];
    await home.createHomeSections(list.map(([type, title, text, settings], position) => ({ type, title, text, settings, position, visible: true })));
  }
  // Sample products should not reach Google. Switched off in the admin under Integrations.
  const settings = container.resolve<IntegrationsService>(INTEGRATIONS);
  if (!(await settings.listIntegrations({ key: "noindex" }, { take: 1 })).length) await settings.createIntegrations({ key: "noindex", enabled: true, settings: {}, secrets: {} } as never);
  if (!saved.has("shop")) await service.createSiteMenus({ key: "shop", settings: shop });
  const { data: keys } = await query.graph({ entity: "api_key", fields: ["token"], filters: { type: "publishable" } as never });
  log.info(`${name} is ready. The website's public key (MEDUSA_PUBLISHABLE_KEY): ${keys[0]?.token ?? "make one in the admin"}`);
}
