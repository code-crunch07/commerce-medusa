import type { MedusaNextFunction, MedusaRequest, MedusaResponse } from "@medusajs/framework/http";

/** The address of the visitor, as added by the web server in front of us. */
export const visitor = (req: MedusaRequest) => String(req.headers["x-forwarded-for"] ?? "").split(",").pop()!.trim() || req.socket.remoteAddress;
const WINDOW = 15 * 60_000;
/**
 * Stops guessing: after 10 failed tries for the same key, that key has to wait 15 minutes.
 * With `every`, all requests count and not only failed ones (for example, requests that send an email).
 * Kept in memory, so with several servers each one counts for itself.
 */
export function limitFailures(name: string, keyOf: (body: Record<string, unknown>, req: MedusaRequest) => unknown, { max = 10, every = false } = {}) {
  const seen = new Map<string, { n: number; until: number }>();
  return (req: MedusaRequest, res: MedusaResponse, next: MedusaNextFunction) => {
    const key = String(keyOf((req.body ?? {}) as Record<string, unknown>, req) ?? "").trim().toLowerCase().slice(0, 200), now = Date.now();
    if (seen.size > 10_000) for (const [k, v] of seen) if (v.until < now) seen.delete(k);
    const e = seen.get(key);
    if (e && e.until > now && e.n >= max) return void res.status(429).json({ type: "too_many_attempts", message: `Too many ${name} attempts. Try again in 15 minutes.` });
    const count = () => { const c = seen.get(key); if (c && c.until > Date.now()) c.n++; else seen.set(key, { n: 1, until: Date.now() + WINDOW }); };
    if (every) count();
    else res.on("finish", () => {
      if (res.statusCode < 400) return void seen.delete(key);
      if (res.statusCode < 500) count();
    });
    next();
  };
}
