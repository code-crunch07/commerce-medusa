import { getShop } from "../../../lib/menus";
import type { AuthenticatedMedusaRequest, MedusaResponse } from "@medusajs/framework/http";
import { ContainerRegistrationKeys } from "@medusajs/framework/utils";
import { z } from "@medusajs/framework/zod";
import { read, words } from "../../../lib/fields";
import { integration } from "../../../lib/integrations";
import { writeProduct } from "../../../lib/write-product";

/** Says whether the button on Add product can be used. */
export async function GET(_: AuthenticatedMedusaRequest, res: MedusaResponse) { res.json({ ready: !!(await integration("claude")) }); }
const BODY = z.object({ photos: z.array(z.object({ type: z.enum(["image/jpeg", "image/png", "image/webp"]), data: z.string().max(3_000_000, "One of the photos is too large.").regex(/^[A-Za-z0-9+/]+=*$/, "One of the photos could not be read.") })).min(1, "Add a photo first.").max(5, "Use at most 5 photos."), name: words("the name", 150), note: words("the note", 500) });
/** Writes the details from the photos. Nothing is saved: the shop checks and publishes. */
export async function POST(req: AuthenticatedMedusaRequest, res: MedusaResponse) {
  const b = read(BODY, req.body), { data } = await req.scope.resolve(ContainerRegistrationKeys.QUERY).graph({ entity: "product_category", fields: ["id", "name", "parent_category.name"] });
  const categories = (data as any[]).map((c) => ({ id: c.id as string, name: c.parent_category ? `${c.parent_category.name} > ${c.name}` : c.name })).sort((a, z) => a.name.localeCompare(z.name));
  res.json(await writeProduct(b.photos, b.name, b.note, categories, await getShop(req.scope)));
}
