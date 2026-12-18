import type { MedusaRequest, MedusaResponse } from "@medusajs/framework/http";
import { homepage } from "../../../lib/homepage";

export async function GET(req: MedusaRequest, res: MedusaResponse) {
  const list = await homepage(req.scope).listHomeSections({ visible: true }, { take: 100, order: { position: "ASC", created_at: "ASC" } });
  res.json({ sections: list.map(({ id, type, title, text, settings }) => ({ id, type, title, text, settings })) });
}
