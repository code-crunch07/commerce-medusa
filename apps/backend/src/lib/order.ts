import { z } from "@medusajs/framework/zod";
import { invalid } from "./fields";

/** Reads a new order. Every item must be listed once, so a list from an old page cannot scramble it. */
export function readOrder(body: unknown, have: { id: string }[]) {
  const b = z.object({ ids: z.array(z.string()).max(100) }).safeParse(body), ids = b.success ? b.data.ids : [];
  if (ids.length !== have.length || new Set(ids).size !== ids.length || have.some((s) => !ids.includes(s.id))) throw invalid("This list has changed. Refresh the page and try again.");
  return ids.map((id, position) => ({ id, position }));
}
