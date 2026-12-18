import type { MedusaRequest, MedusaResponse } from "@medusajs/framework/http";
import { minutes } from "../../../../lib/blog";
import { extras } from "../../../../lib/extras";

/** One published post. Drafts and posts set for later are not found. */
export async function GET(req: MedusaRequest, res: MedusaResponse) {
  const [p] = await extras(req.scope).listBlogPosts({ handle: req.params.handle, published_at: { $lte: new Date() } }, { take: 1 });
  if (!p) return void res.status(404).json({ message: "Not found" });
  res.json({ post: { ...p, minutes: minutes(p.body) } });
}
