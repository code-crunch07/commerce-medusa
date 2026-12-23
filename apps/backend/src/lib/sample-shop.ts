import type { MedusaContainer } from "@medusajs/framework/types";
import { ContainerRegistrationKeys, MedusaError, Modules, ProductStatus } from "@medusajs/framework/utils";
import { createProductCategoriesWorkflow, createProductsWorkflow, createProductTagsWorkflow, createPromotionsWorkflow, updateProductCategoriesWorkflow, updateSalesChannelsWorkflow, updateStockLocationsWorkflow, updateProductsWorkflow, updateStoresWorkflow } from "@medusajs/medusa/core-flows";
import { cleanDesign } from "./design-options";
import { homepage } from "./homepage";
import { menus, readMenu, type Shop } from "./menus";
import { slides } from "./slides";
import { RING_PRODUCT } from "../workflows/add-ring-to-cart";
import { INTEGRATIONS } from "../modules/integrations";
import type IntegrationsService from "../modules/integrations/service";

export type Link = [string, string];
/** One sample product. The first option is the colour or metal, the second one is the size. */
export type Piece = {
  id: string; title: string; category: string; type: string; tags: string[]; text: string; points: string[]; badges: string[]; box: string[]; details: Record<string, string>;
  look: { name: string; values: [string, string][] }; size?: { name: string; values: string[] }; price: number; mrp?: number; /** Unsplash photos: the product, then it being worn */ photos: string[]; rank?: number; trending?: boolean; isNew?: boolean; with?: string[];
};
export type Card = { title: string; text: string; button: string; link: string; piece: string; tone?: string };
export type Sample = {
  type: Shop["type"]; /** Starts the code of each sample product */ prefix: string; code: string; gst: number;
  categories: { handle: string; name: string; description: string; types: string[] }[]; pieces: Piece[];
  top: Link[]; phone: Link[]; occasions: string[]; help: Link[]; about: Link[]; theme: Record<string, string>; design: Record<string, string>; /** Switches the ring builder on */ ring?: boolean;
  slides: { file: string; label: string; title: string; text: string; button: string; link: string }[];
  home: { popular: string; occasions: string; first: string; cards: [Card, Card]; row: { title: string; text: string; pieces: string[]; button: string; link: string }; small: string };
};
/**
 * Turns a new, empty shop into a sample shop. It stops when the shop has other products, so it can never change a shop that is in use.
 * If it was interrupted, run it again: finished parts are left alone.
 */
export async function buildSample(container: MedusaContainer, name: string, sample: Sample) {
  const log = container.resolve(ContainerRegistrationKeys.LOGGER), query = container.resolve(ContainerRegistrationKeys.QUERY), catalogue = container.resolve(Modules.PRODUCT), { prefix, code } = sample;
  const photo = (id: string) => `https://images.unsplash.com/photo-${id}?w=1400&q=80&auto=format&fit=crop`;
  const { data: before } = await query.graph({ entity: "product", fields: ["id", "external_id", "status"] });
  if (before.some((p) => !p.external_id?.startsWith(prefix) && p.external_id !== RING_PRODUCT)) throw new MedusaError(MedusaError.Types.NOT_ALLOWED, "This shop already has its own products. Nothing was changed. Use a new, empty database for a sample shop.");
  const shop = await readMenu(container, "shop", { name, type: sample.type });

  // Categories, and the kinds of product in each
  const cats = async () => new Map((await catalogue.listProductCategories({}, { select: ["id", "handle"], take: 1000 })).map((c) => [c.handle, c.id]));
  const slug = (c: string, t: string) => `${c}-${t.toLowerCase().replace(/[^a-z]+/g, "-")}`;
  let at = await cats();
  const main = sample.categories.flatMap(({ types: _, ...c }, rank) => (at.has(c.handle) ? [] : [{ ...c, rank, is_active: true }]));
  if (main.length) await createProductCategoriesWorkflow(container).run({ input: { product_categories: main } });
  at = await cats();
  const kinds = sample.categories.flatMap((c) => c.types.filter((t) => !at.has(slug(c.handle, t))).map((t) => ({ name: t, handle: slug(c.handle, t), is_active: true, parent_category_id: at.get(c.handle)! })));
  if (kinds.length) await createProductCategoriesWorkflow(container).run({ input: { product_categories: kinds } });
  at = await cats();

  // Occasions
  const tags = async () => new Map((await catalogue.listProductTags({}, { take: 1000 })).map((t) => [t.value, t.id]));
  let tag = await tags();
  const more = [...new Set(sample.pieces.flatMap((p) => p.tags))].filter((t) => !tag.has(t));
  if (more.length) await createProductTagsWorkflow(container).run({ input: { product_tags: more.map((value) => ({ value })) } });
  tag = await tags();

  // Products: every colour or metal has its own photos
  const { data: [profile] } = await query.graph({ entity: "shipping_profile", fields: ["id"] }), { data: [store] } = await query.graph({ entity: "store", fields: ["id", "default_sales_channel_id"] });
  const have = new Set(before.map((p) => p.external_id)), day = (back: number) => new Date(Date.now() - back * 86_400_000).toISOString().slice(0, 10);
  const add = sample.pieces.filter((p) => !have.has(prefix + p.id)).map((p) => {
    const { look, size } = p, pictures = p.photos.map(photo), i = sample.pieces.indexOf(p);
    const variants = look.values.flatMap(([value]) => (size?.values ?? [""]).map((s) => ({ value, s, options: { [look.name]: value, ...(size ? { [size.name]: s } : {}) } })));
    return {
      external_id: prefix + p.id, title: p.title, handle: p.id, description: p.text, status: ProductStatus.PUBLISHED, thumbnail: pictures[0], images: pictures.map((url) => ({ url })),
      category_ids: [at.get(p.category)!, at.get(slug(p.category, p.type))!], tag_ids: p.tags.map((t) => tag.get(t)!), shipping_profile_id: profile.id, sales_channels: [{ id: store.default_sales_channel_id! }],
      options: [{ title: look.name, values: look.values.map((v) => v[0]), is_exclusive: true }, ...(size ? [{ title: size.name, values: size.values, is_exclusive: true }] : [])],
      metadata: {
        full_name: p.title, brand: name, badges: p.badges, highlights: p.points, listed_on: day(p.isNew ? i : 60 + i), in_the_box: p.box, [sample.type]: p.details,
        ...(p.rank ? { best_seller_rank: p.rank } : {}), ...(p.trending ? { trending: true } : {}), ...(p.isNew ? { is_new: true } : {}),
      },
      variants: variants.map(({ value, s, options }, n) => ({
        title: s ? `${value}, size ${s}` : value, thumbnail: pictures[0], options, manage_inventory: false, allow_backorder: false, prices: [{ currency_code: "inr", amount: p.price }],
        metadata: { key: `${prefix}${p.id}-${n + 1}`, attributes: options, image: pictures[0], mrp: p.mrp ?? p.price, is_default: n === 0 },
      })),
    };
  });
  for (let i = 0; i < add.length; i += 8) await createProductsWorkflow(container).run({ input: { products: add.slice(i, i + 8) as never } });
  const { data: all } = await query.graph({ entity: "product", fields: ["id", "external_id", "metadata"] }), pid = new Map(all.map((p) => [p.external_id!.slice(prefix.length), p.id]));
  if (add.length) await updateProductsWorkflow(container).run({ input: { products: sample.pieces.filter((p) => p.with).map((p) => ({ id: pid.get(p.id)!, metadata: { ...(all.find((x) => x.id === pid.get(p.id))?.metadata ?? {}), goes_with: p.with!.map((w) => pid.get(w)!) } })) } });
  log.info(`Products added: ${add.length}`);

  // An older sample shop: its earlier sample products are kept as drafts, and what showed them now shows the new ones.
  const old = new Set(before.filter((p) => p.status === ProductStatus.PUBLISHED && p.external_id?.startsWith(prefix) && !sample.pieces.some((x) => prefix + x.id === p.external_id)).map((p) => p.id)), h = sample.home;
  if (old.size) {
    await updateProductsWorkflow(container).run({ input: { products: [...old].map((id) => ({ id, status: ProductStatus.DRAFT })) } });
    const { data: filled } = await query.graph({ entity: "product_category", fields: ["id", "products.id"], pagination: { take: 1000 } });
    const empty = filled.filter((c) => c.products?.length && c.products.every((p: { id: string } | null) => p && old.has(p.id))).map((c) => c.id);
    if (empty.length) await updateProductCategoriesWorkflow(container).run({ input: { selector: { id: empty }, update: { is_active: false } } });
    const show = slides(container), first = (await show.listHomeSlides({}, { take: 50, order: { position: "ASC" } })).filter((s) => s.image_url?.includes("/static/"));
    await show.updateHomeSlides(first.map((s, i) => { const x = sample.slides[i]; if (!x) return { id: s.id, visible: false }; const { file, ...words } = x; return { id: s.id, ...words, image_url: photo(file), mobile_image_url: null }; }));
    const home = homepage(container);
    for (const s of await home.listHomeSections({}, { take: 100 })) {
      const x = s.settings as { product_ids?: string[]; banners?: { product_id: string | null }[] };
      if (x.product_ids?.some((id) => old.has(id))) await home.updateHomeSections({ id: s.id, title: h.row.title, text: h.row.text, settings: { ...x, product_ids: h.row.pieces.map((id) => pid.get(id)!), button: h.row.button, link: h.row.link } });
      if (x.banners?.some((b) => b.product_id && old.has(b.product_id))) { let n = 0; await home.updateHomeSections({ id: s.id, settings: { ...x, banners: x.banners.map((b) => { if (!b.product_id || !old.has(b.product_id)) return b; const { piece, tone = "grey", ...c } = h.cards[n++ % 2]; return { ...b, ...c, tone, product_id: pid.get(piece)! }; }) } }); }
    }
    log.info(`Earlier sample products kept as drafts: ${old.size}`);
  }

  // Shop name, GST and the welcome offer
  await updateStoresWorkflow(container).run({ input: { selector: { id: store.id }, update: { name } } });
  await updateSalesChannelsWorkflow(container).run({ input: { selector: { id: store.default_sales_channel_id! }, update: { name: `${name} website` } } });
  // A new shop starts with the Etzin address on its stock location.
  for (const place of await container.resolve(Modules.STOCK_LOCATION).listStockLocations({}, { take: 10, relations: ["address"] })) if (place.address?.address_1?.startsWith("Sahar"))
    await updateStockLocationsWorkflow(container).run({ input: { selector: { id: place.id }, update: { name: "Main shop", address: { address_1: "Your shop address", city: "Mumbai", province: "Maharashtra", postal_code: "400001", country_code: "in" } } } });
  const tax = container.resolve(Modules.TAX);
  // PLACEHOLDER: a usual rate for these goods. The shop must confirm its own rates before selling.
  for (const r of await tax.listTaxRates({}, { take: 50 })) if (r.is_default && r.code === "GST18") await tax.updateTaxRates(r.id, { name: "GST", code: `GST${sample.gst}`, rate: sample.gst });
  if (!(await container.resolve(Modules.PROMOTION).listPromotions({ code: code })).length)
    await createPromotionsWorkflow(container).run({ input: { promotionsData: [{ code: code, type: "standard", status: "active", is_tax_inclusive: true, application_method: { type: "percentage", target_type: "items", allocation: "across", value: 5, currency_code: "inr" } }] } });

  // Menus, contact details, colours and design
  const l = (...x: Link[]) => x.map(([label, url]) => ({ label, url, visible: true })), service = menus(container), saved = new Set((await service.listSiteMenus({}, { take: 20 })).map((m) => m.key));
  const cat = sample.categories.map((c): Link => [c.name, `/categories/${c.handle}`]), occasion = sample.occasions.map((t): Link => [t, `/products?setup=${t}`]);
  const pages: Record<string, unknown> = {
    contact: { whatsapp: "+91 90000 00000", phone: "+91 90000 00000", email: "hello@example.com", address: ["Your shop address", "City and pincode"], landmark: "", map: null, hours: { weekdays: ["11:00", "20:00"], saturday: ["11:00", "20:00"], sunday: null }, social: { instagram: null, youtube: null, facebook: null } },
    offer: { visible: true, code, text: "5% off" },
    top: { text: "Free shipping above ₹499", offer: `Use code ${code} for 5% off`, code, links: l(...sample.top) },
    main: { links: l(["New", "/new"], ["Guides", "/guides"], ["Deals", "/deals"]) },
    phone: { first: l(["New arrivals", "/new"], ["Deals", "/deals"]), last: l(...sample.phone) },
    footer: { columns: [
      { title: "Shop", links: l(...cat, ["All products", "/products"]) }, { title: "Shop by occasion", links: l(...occasion) }, { title: "Help", links: l(...sample.help) }, { title: "About us", links: l(...sample.about) },
    ], legal: l(["Privacy", "/help/privacy-policy"], ["Terms", "/help/terms-and-conditions"], ["Refunds", "/help/refund-policy"]) },
    categories: { items: sample.categories.map((c) => ({ handle: c.handle, label: c.name, bar: true, visible: true, type_order: c.types, hidden_types: [], product_id: null })) },
    theme: sample.theme, design: cleanDesign(sample.design),
  };
  const ready: { key: string; settings: Record<string, unknown> }[] = [];
  for (const [key, body] of Object.entries(pages)) if (!saved.has(key)) ready.push({ key, settings: await readMenu(container, key, body) });
  if (ready.length) await service.createSiteMenus(ready);
  // A shop from before the shop designs existed gets the one made for it. A design that was chosen in the admin is kept.
  const [look] = await service.listSiteMenus({ key: "design" }, { take: 1 });
  if (look && !(look.settings as Record<string, unknown>).style) await service.updateSiteMenus({ id: look.id, settings: cleanDesign({ ...look.settings, ...sample.design }) });

  // Links to sample categories that are now hidden leave the footer.
  const hidden = new Set((await container.resolve(Modules.PRODUCT).listProductCategories({ is_active: false }, { take: 200 })).map((c) => `/categories/${c.handle}`));
  const [foot] = await service.listSiteMenus({ key: "footer" }, { take: 1 }), cols = (foot?.settings as { columns?: { title: string; links: { url: string }[] }[] } | undefined)?.columns ?? [];
  if (cols.some((c) => c.links.some((x) => hidden.has(x.url)))) await service.updateSiteMenus({ id: foot.id, settings: { ...foot.settings, columns: cols.map((c) => ({ ...c, links: c.links.filter((x) => !hidden.has(x.url)) })) } });

  // Slides and homepage
  const home = homepage(container), show = slides(container);
  if (!(await show.listHomeSlides({}, { take: 1, withDeleted: true })).length)
    await show.createHomeSlides(sample.slides.map(({ file, ...s }, position) => ({ ...s, kind: "banner" as const, points: [] as unknown as Record<string, unknown>, tone: "grey" as const, overlay: "left" as const, ink: "dark" as const, image_url: photo(file), mobile_image_url: null, product_id: null, visible: true, position })));
  if (!(await home.listHomeSections({}, { take: 1, withDeleted: true })).length) {
    const card = ({ piece, tone = "grey", ...c }: Card) => ({ kind: "link", ...c, tone, product_id: pid.get(piece)!, image_url: null, code: null });
    const list: [string, string, string, Record<string, unknown>][] = [
      ["trust", "", "", { items: [{ title: "Free shipping", text: "On orders above ₹499" }, { title: "7-day returns", text: "Refund or replacement" }, { title: "GST invoice", text: "Add your GSTIN at checkout" }, { title: "Secure payment", text: "UPI, cards, net banking" }] }],
      ["categories", "Shop by category", "", {}],
      ["popular", h.popular, "", {}],
      ["setups", "Shop by occasion", h.occasions, {}],
      ["banners", "", "", { banners: [{ kind: "code", title: h.first, text: "Enter this code in your cart.", tone: "grey", button: "", link: null, product_id: null, image_url: null, code }, ...h.cards.map(card)] }],
      ["products", h.row.title, h.row.text, { source: "picked", category: null, product_ids: h.row.pieces.map((id) => pid.get(id)!), background: "white", button: h.row.button, link: h.row.link }],
      ["small", h.small, "", {}],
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
  if (sample.ring && !(await settings.listIntegrations({ key: "ring" }, { take: 1 })).length) await settings.createIntegrations({ key: "ring", enabled: true, settings: {}, secrets: {} } as never);
  if (!saved.has("shop")) await service.createSiteMenus({ key: "shop", settings: shop });
  const { data: keys } = await query.graph({ entity: "api_key", fields: ["token"], filters: { type: "publishable" } as never });
  log.info(`${name} is ready. The website's public key (MEDUSA_PUBLISHABLE_KEY): ${keys[0]?.token ?? "make one in the admin"}`);
}
