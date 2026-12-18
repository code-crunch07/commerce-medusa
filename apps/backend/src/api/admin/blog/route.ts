import type { AuthenticatedMedusaRequest, MedusaResponse } from "@medusajs/framework/http";
import { handleOf, PostBody, postFields } from "../../../lib/blog";
import { extras } from "../../../lib/extras";
import { invalid, read } from "../../../lib/fields";

/** All posts, newest first, without their bodies. */
export async function GET(req: AuthenticatedMedusaRequest, res: MedusaResponse) {
  const posts = await extras(req.scope).listBlogPosts({}, { select: ["id", "handle", "title", "summary", "cover", "author", "published_at", "created_at", "updated_at"], order: { created_at: "DESC" }, take: 500 });
  res.json({ posts });
}
/** A new post. Its web address comes from the title unless one was typed. */
export async function POST(req: AuthenticatedMedusaRequest, res: MedusaResponse) {
  const b = read(PostBody, req.body), service = extras(req.scope), fields = postFields(b);
  let handle = b.handle || handleOf(b.title);
  if (b.handle) { if ((await service.listBlogPosts({ handle }, { take: 1 })).length) throw invalid("Another post already uses this web address. Choose another one."); }
  else for (let n = 2; (await service.listBlogPosts({ handle }, { take: 1 })).length; n++) handle = `${handleOf(b.title).slice(0, 75)}-${n}`;
  res.json({ post: await service.createBlogPosts({ ...fields, handle }) });
}
