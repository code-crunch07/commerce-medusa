import type { MedusaContainer } from "@medusajs/framework/types";
import { ContainerRegistrationKeys, Modules } from "@medusajs/framework/utils";
import { createInventoryItemsWorkflow, createInventoryLevelsWorkflow, createReservationsWorkflow, deleteReservationsWorkflow, updateInventoryLevelsWorkflow, updateProductVariantsWorkflow } from "@medusajs/medusa/core-flows";
import { invalid } from "./fields";
import { listOrders } from "./shop-orders";

/** Sets how many are on the shelf. A number starts counting the stock, and null stops counting, so the option can always be bought. */
export async function setStock(c: MedusaContainer, entries: { variant_id: string; quantity: number | null }[]) {
  const query = c.resolve(ContainerRegistrationKeys.QUERY), link = c.resolve(ContainerRegistrationKeys.LINK), ids = entries.map((e) => e.variant_id);
  const [{ data: variants }, { data: [place] }] = await Promise.all([
    query.graph({ entity: "product_variant", fields: ["id", "title", "sku", "manage_inventory", "allow_backorder", "product.title", "inventory_items.inventory_item_id", "inventory_items.inventory.location_levels.id", "inventory_items.inventory.location_levels.location_id"], filters: { id: ids } }),
    query.graph({ entity: "stock_location", fields: ["id"], pagination: { take: 1, skip: 0, order: { created_at: "ASC" } } }),
  ]);
  if (!place) throw invalid("Add a stock location under Settings first.");
  const have = new Map((variants as any[]).map((v) => [v.id, v]));
  // Everything is checked before anything is saved.
  for (const id of ids) {
    const v = have.get(id);
    if (!v) throw invalid("This product has changed. Refresh the page and try again.");
    if ((v.inventory_items ?? []).length > 1 || (v.inventory_items?.[0]?.inventory?.location_levels ?? []).some((l: any) => l.location_id !== place.id)) throw invalid("This stock is kept in more than one place. Change it under Filters and sorting.");
  }
  const started = new Map<string, string>(), stopped: string[] = [];
  for (const { variant_id, quantity } of entries) {
    const v = have.get(variant_id)!;
    let item: string | undefined = v.inventory_items?.[0]?.inventory_item_id;
    if (quantity === null) { if (v.manage_inventory) { stopped.push(variant_id); if (item) await release(c, item); } continue; }
    if (!item) {
      const { result } = await createInventoryItemsWorkflow(c).run({ input: { items: [{ sku: v.sku ?? undefined, title: [v.product?.title, v.title !== "Default" && v.title].filter(Boolean).join(", "), requires_shipping: true, location_levels: [{ location_id: place.id, stocked_quantity: quantity }] }] } });
      item = result[0].id;
      await link.create({ [Modules.PRODUCT]: { variant_id }, [Modules.INVENTORY]: { inventory_item_id: item }, data: { required_quantity: 1 } } as never);
    } else {
      const level = { inventory_item_id: item, location_id: place.id, stocked_quantity: quantity };
      if (v.inventory_items[0].inventory?.location_levels?.length) await updateInventoryLevelsWorkflow(c).run({ input: { updates: [level] } });
      else await createInventoryLevelsWorkflow(c).run({ input: { inventory_levels: [level] } });
    }
    if (!v.manage_inventory || v.allow_backorder) started.set(variant_id, item);
  }
  const change = [...[...started.keys()].map((id) => ({ id, manage_inventory: true, allow_backorder: false })), ...stopped.map((id) => ({ id, manage_inventory: false }))];
  if (change.length) await updateProductVariantsWorkflow(c).run({ input: { product_variants: change } });
  if (started.size) await reserve(c, started, place.id);
}
async function release(c: MedusaContainer, inventory_item_id: string) {
  const { data } = await c.resolve(ContainerRegistrationKeys.QUERY).graph({ entity: "reservation", fields: ["id", "line_item_id"], filters: { inventory_item_id } }), ids = (data as any[]).filter((r) => r.line_item_id).map((r) => r.id as string);
  if (ids.length) await deleteReservationsWorkflow(c).run({ input: { ids } });
}
/** Orders placed before the counting began get their items set aside. Without this, Medusa refuses to pack them. */
async function reserve(c: MedusaContainer, items: Map<string, string>, location_id: string) {
  const { rows } = await listOrders(c, ["id", "status", "items.id", "items.variant_id", "items.quantity", "items.detail.fulfilled_quantity"], { status: "pending" }, 1000);
  const open = rows.filter((o) => o.status === "pending").flatMap((o) => o.items ?? []).map((i: any) => ({ id: i.id, variant: i.variant_id, left: Number(i.quantity) - Number(i.detail?.fulfilled_quantity ?? 0) })).filter((i) => items.has(i.variant) && i.left > 0);
  if (!open.length) return;
  const { data } = await c.resolve(ContainerRegistrationKeys.QUERY).graph({ entity: "reservation", fields: ["line_item_id"], filters: { line_item_id: open.map((i) => i.id) } }), done = new Set((data as any[]).map((r) => r.line_item_id)), todo = open.filter((i) => !done.has(i.id));
  if (todo.length) await createReservationsWorkflow(c).run({ input: { reservations: todo.map((i) => ({ inventory_item_id: items.get(i.variant)!, location_id, quantity: i.left, line_item_id: i.id, allow_backorder: true })) } });
}
