import type { MedusaRequest, MedusaResponse } from "@medusajs/framework/http";
import { extras } from "../../../../lib/extras";

export async function GET(req: MedusaRequest, res: MedusaResponse) { res.json({ ratings: await extras(req.scope).ratings() }); }
