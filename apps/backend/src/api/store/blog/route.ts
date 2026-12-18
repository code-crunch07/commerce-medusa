import type { MedusaRequest, MedusaResponse } from "@medusajs/framework/http";
import { minutes } from "../../../lib/blog";
import { extras } from "../../../lib/extras";

/** Published posts, newest first, for the blog page. */
export async function GET(req: MedusaRequest, res: MedusaResponse) {
  const all = await extras(req.scope).listBlogPosts({ published_at: { $lte: new Date() } }, { order: { published_at: "DESC" }, take: 500 });
  res.json({ posts: all.map(({ body, ...p }) => ({ ...p, minutes: minutes(body) })) });
}
