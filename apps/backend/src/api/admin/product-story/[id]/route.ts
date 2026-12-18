import type { AuthenticatedMedusaRequest, MedusaResponse } from "@medusajs/framework/http";
import { Modules } from "@medusajs/framework/utils";
import { z } from "@medusajs/framework/zod";
import { extras } from "../../../../lib/extras";
import { invalid, read } from "../../../../lib/fields";
import { cleanHtml } from "../../../../lib/rich";

/** The description with pictures for one product. */
export async function GET(req: AuthenticatedMedusaRequest, res: MedusaResponse) {
  const [s] = await extras(req.scope).listProductStories({ product_id: req.params.id }, { take: 1 });
  res.json({ body: s?.body ?? "" });
}
export async function POST(req: AuthenticatedMedusaRequest, res: MedusaResponse) {
  const id = req.params.id, { body } = read(z.object({ body: z.string() }), req.body), service = extras(req.scope);
  if (!(await req.scope.resolve(Modules.PRODUCT).listProducts({ id }, { take: 1 })).length) throw invalid("This product no longer exists.");
  let html: string; try { html = cleanHtml(body); } catch (e) { throw invalid((e as Error).message); }
  const [s] = await service.listProductStories({ product_id: id }, { take: 1 });
  if (!html) { if (s) await service.deleteProductStories(s.id); return void res.json({ body: "" }); }
  res.json({ body: (s ? await service.updateProductStories({ id: s.id, body: html }) : await service.createProductStories({ product_id: id, body: html })).body });
}
