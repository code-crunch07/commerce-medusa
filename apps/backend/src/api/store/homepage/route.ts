import type { MedusaRequest, MedusaResponse } from "@medusajs/framework/http";
import { homepage, withKeys } from "../../../lib/homepage";

export async function GET(req: MedusaRequest, res: MedusaResponse) {
  const list = await homepage(req.scope).listHomeSections({}, { take: 100, order: { position: "ASC", created_at: "ASC" } });
  res.json({ sections: withKeys(list).filter((s) => s.visible).map(({ id, key, type, title, text, settings }) => ({ id, key, type, title, text, settings })) });
}
