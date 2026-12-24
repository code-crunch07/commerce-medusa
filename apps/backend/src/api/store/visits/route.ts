import type { MedusaRequest, MedusaResponse } from "@medusajs/framework/http";
import { read } from "../../../lib/fields";
import { book, openTimes, VisitBody, visitRules } from "../../../lib/visits";

/** The times that can be booked. */
export async function GET(req: MedusaRequest, res: MedusaResponse) { const r = await visitRules(); res.json(r ? { kinds: r.kinds, minutes: r.minutes, days: await openTimes(req.scope, r) } : { kinds: [], minutes: 0, days: [] }); }
export async function POST(req: MedusaRequest, res: MedusaResponse) { const b = read(VisitBody, req.body); res.status(201).json({ id: b.website ? null : await book(req.scope, b) }); }
