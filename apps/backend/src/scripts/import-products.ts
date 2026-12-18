import { ExecArgs } from "@medusajs/framework/types";
import { ContainerRegistrationKeys, Modules, ProductStatus } from "@medusajs/framework/utils";
import {
  createInventoryLevelsWorkflow,
  createProductCategoriesWorkflow,
  createProductsWorkflow,
  createProductTagsWorkflow,
  updateProductsWorkflow,
} from "@medusajs/medusa/core-flows";
import catalogue from "../data/etzin-products.json";

const FILES = `${process.env.MEDUSA_BACKEND_URL || "http://localhost:9000"}/static`;

/** Safe to run again: matches products on external_id, updates those and creates the rest. */
export default async function importProducts({ container }: ExecArgs) {
  const logger = container.resolve(ContainerRegistrationKeys.LOGGER);
  const query = container.resolve(ContainerRegistrationKeys.QUERY);
  const productModule = container.resolve(Modules.PRODUCT);

  // Categories
  const cat: Record<string, string> = {};
  const load = async () =>
    (await productModule.listProductCategories({}, { select: ["id", "handle"], take: 1000 })).forEach((c) => (cat[c.handle] = c.id));
  await load();
  const top = catalogue.categories.filter((c) => !cat[c.handle]);
  if (top.length) {
    await createProductCategoriesWorkflow(container).run({
      input: { product_categories: top.map(({ children, ...c }) => ({ ...c, is_active: true })) },
    });
    await load();
  }
  const subs = catalogue.categories.flatMap((c) => c.children.filter((s) => !cat[s.handle]).map((s) => ({ ...s, is_active: true, parent_category_id: cat[c.handle] })));
  if (subs.length) {
    await createProductCategoriesWorkflow(container).run({ input: { product_categories: subs } });
    await load();
  }
  const subHandle = (c: string, name: string) => catalogue.categories.find((x) => x.handle === c)!.children.find((s) => s.name === name)!.handle;

  // Tags: what the product is for, such as Home Theatre
  const wanted = [...new Set(catalogue.products.flatMap((p) => p.tags as string[]))];
  const tag: Record<string, string> = {};
  const loadTags = async () => (await productModule.listProductTags({}, { take: 1000 })).forEach((t) => (tag[t.value] = t.id));
  await loadTags();
  const newTags = wanted.filter((t) => !tag[t]);
  if (newTags.length) {
    await createProductTagsWorkflow(container).run({ input: { product_tags: newTags.map((value) => ({ value })) } });
    await loadTags();
  }

  const { data: [profile] } = await query.graph({ entity: "shipping_profile", fields: ["id"] });
  const { data: [store] } = await query.graph({ entity: "store", fields: ["default_sales_channel_id"] });
  const { data: existing } = await query.graph({
    entity: "product",
    fields: ["id", "external_id", "variants.id", "variants.metadata"],
  });
  const found = new Map(existing.map((p) => [p.external_id, p]));

  const toInput = (p: (typeof catalogue.products)[number]) => {
    const old = found.get(p.id);
    const oldVariant = new Map((old?.variants ?? []).map((v: { metadata?: Record<string, unknown> | null; id?: string } | null) => [v?.metadata?.key, v?.id]));
    const thumb = p.thumbnail ? `${FILES}/${p.thumbnail}` : p.gallery[0];
    return {
      ...(old ? { id: old.id } : { options: p.options.map((o) => ({ ...o, is_exclusive: true })) }),
      external_id: p.id,
      title: p.title,
      handle: p.handle,
      description: p.description,
      status: ProductStatus.PUBLISHED,
      thumbnail: thumb,
      images: [...(p.thumbnail ? [thumb] : []), ...p.gallery].map((url) => ({ url })),
      category_ids: [cat[p.category], cat[subHandle(p.category, p.subcategory)]],
      tag_ids: (p.tags as string[]).map((t) => tag[t]),
      shipping_profile_id: profile.id,
      sales_channels: [{ id: store.default_sales_channel_id! }],
      metadata: p.metadata,
      variants: p.variants.map((v) => ({
        ...(oldVariant.get(v.key) ? { id: oldVariant.get(v.key) } : {}),
        title: v.title,
        options: v.options as unknown as Record<string, string>,
        // Real stock counts are not known yet, so only sold-out products track stock (at zero).
        manage_inventory: !p.in_stock,
        allow_backorder: false,
        prices: [{ currency_code: "inr", amount: v.price }],
        metadata: { key: v.key, mrp: v.mrp, attributes: v.attributes, image: v.image, is_default: v.is_default },
      })),
    };
  };

  const add = catalogue.products.filter((p) => !found.has(p.id)).map(toInput);
  const change = catalogue.products.filter((p) => found.has(p.id)).map(toInput);
  for (let i = 0; i < add.length; i += 50) {
    await createProductsWorkflow(container).run({ input: { products: add.slice(i, i + 50) as any } });
    logger.info(`Created ${Math.min(i + 50, add.length)} of ${add.length}`);
  }
  for (let i = 0; i < change.length; i += 50) {
    await updateProductsWorkflow(container).run({ input: { products: change.slice(i, i + 50) as any } });
    logger.info(`Updated ${Math.min(i + 50, change.length)} of ${change.length}`);
  }
  // Give tracked (sold-out) variants a zero stock record, so stock can be edited in the admin.
  const { data: [location] } = await query.graph({ entity: "stock_location", fields: ["id"] });
  const { data: items } = await query.graph({ entity: "inventory_item", fields: ["id", "location_levels.id", "variants.manage_inventory"] });
  const levels = items
    .filter((i) => !i.location_levels?.length && i.variants?.some((v: { manage_inventory?: boolean | null } | null) => v?.manage_inventory))
    .map((i) => ({ inventory_item_id: i.id, location_id: location.id, stocked_quantity: 0 }));
  if (levels.length) {
    await createInventoryLevelsWorkflow(container).run({ input: { inventory_levels: levels } });
  }
  logger.info(`Zero-stock records added: ${levels.length}`);
  logger.info(`Import finished: ${add.length} created, ${change.length} updated.`);
}
