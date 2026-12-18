import type { AuthenticatedMedusaRequest, MedusaResponse } from "@medusajs/framework/http";
import { z } from "@medusajs/framework/zod";
import { batchLinkProductsToCollectionWorkflow, createCollectionsWorkflow } from "@medusajs/medusa/core-flows";
import { invalid, productInfo, read } from "../../../lib/fields";
import { ABOUT, NAME, SLUG, unused } from "../../../lib/shop-categories";
import { collections } from "../../../lib/shop-collections";

const LIMIT = 20;
export async function GET(req: AuthenticatedMedusaRequest, res: MedusaResponse) {
  const { status = "", q = "", offset = "0" } = req.query as Record<string, string>, skip = Math.max(0, Math.floor(Number(offset)) || 0), term = String(q).trim().toLowerCase();
  const rows = (await collections(req.scope)).filter((x) => (!term || x.name.toLowerCase().includes(term)) && (!status || x.visible === (status === "visible")));
  res.json({ count: rows.length, offset: skip, limit: LIMIT, collections: rows.slice(skip, skip + LIMIT).map(({ metadata: _, ...x }) => x) });
}
const BODY = z.object({ name: NAME, about: ABOUT, product_ids: z.array(z.string().max(100)).max(100, "Add up to 100 products at a time.").default([]).transform((l) => [...new Set(l)]) });
export async function POST(req: AuthenticatedMedusaRequest, res: MedusaResponse) {
  const b = read(BODY, req.body), all = await collections(req.scope), base = SLUG(b.name), used = new Set(all.map((x) => x.handle));
  unused(b.name, all);
  if ((await productInfo(req.scope, b.product_ids)).size !== b.product_ids.length) throw invalid("One of these products no longer exists. Take it out and try again.");
  let handle = base; for (let i = 2; used.has(handle); i++) handle = `${base}-${i}`;
  const { result: [made] } = await createCollectionsWorkflow(req.scope).run({ input: { collections: [{ title: b.name, handle, metadata: { about: b.about } }] } });
  if (b.product_ids.length) await batchLinkProductsToCollectionWorkflow(req.scope).run({ input: { id: made.id, add: b.product_ids } });
  res.json({ id: made.id });
}
