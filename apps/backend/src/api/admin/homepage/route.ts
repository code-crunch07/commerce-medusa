import type { AuthenticatedMedusaRequest, MedusaResponse } from "@medusajs/framework/http";
import { invalid, productInfo } from "../../../lib/fields";
import { ADDABLE, homepage, MAX_SECTIONS, readSection, usedProducts, withKeys } from "../../../lib/homepage";

export async function GET(req: AuthenticatedMedusaRequest, res: MedusaResponse) {
  const list = await homepage(req.scope).listHomeSections({}, { take: 100, order: { position: "ASC", created_at: "ASC" } }), info = await productInfo(req.scope, [...new Set(list.flatMap(usedProducts))]);
  res.json({
    sections: withKeys(list).map((s) => ({ ...s, can_delete: ADDABLE.includes(s.type) })),
    products: [...info.values()].map(({ id, title, thumbnail }) => ({ id, title, thumbnail })),
  });
}

/** Adds a product row or a row of banners at the end. */
export async function POST(req: AuthenticatedMedusaRequest, res: MedusaResponse) {
  const body = (req.body ?? {}) as Record<string, unknown>, type = String(body.type ?? ""), service = homepage(req.scope);
  if (!ADDABLE.includes(type)) throw invalid("Choose what to add.");
  const data = await readSection(req.scope, type, body), list = await service.listHomeSections({}, { take: 100, select: ["id", "position"] });
  if (list.length >= MAX_SECTIONS) throw invalid(`You can keep up to ${MAX_SECTIONS} sections. Delete one first.`);
  res.status(201).json({ section: await service.createHomeSections({ ...data, type, visible: body.visible !== false, position: Math.max(-1, ...list.map((s) => s.position)) + 1 }) });
}
