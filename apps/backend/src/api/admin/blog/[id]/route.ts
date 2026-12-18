import type { AuthenticatedMedusaRequest, MedusaResponse } from "@medusajs/framework/http";
import { PostBody, postFields } from "../../../../lib/blog";
import { extras } from "../../../../lib/extras";
import { invalid, read } from "../../../../lib/fields";

const one = async (req: AuthenticatedMedusaRequest) => {
  const [p] = await extras(req.scope).listBlogPosts({ id: req.params.id }, { take: 1 });
  if (!p) throw invalid("This post no longer exists.");
  return p;
};
export async function GET(req: AuthenticatedMedusaRequest, res: MedusaResponse) { res.json({ post: await one(req) }); }
export async function POST(req: AuthenticatedMedusaRequest, res: MedusaResponse) {
  const was = await one(req), b = read(PostBody, req.body), service = extras(req.scope), handle = b.handle || was.handle;
  if (handle !== was.handle && (await service.listBlogPosts({ handle }, { take: 1 })).length) throw invalid("Another post already uses this web address. Choose another one.");
  res.json({ post: await service.updateBlogPosts({ id: was.id, ...postFields(b, was), handle }) });
}
export async function DELETE(req: AuthenticatedMedusaRequest, res: MedusaResponse) {
  const p = await one(req);
  await extras(req.scope).deleteBlogPosts(p.id);
  res.json({ id: p.id, deleted: true });
}
