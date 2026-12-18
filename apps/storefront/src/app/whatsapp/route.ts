import { NextResponse } from "next/server";
import { waLink } from "@/lib/details";
import { getDetails } from "@/lib/menus";

/** /whatsapp opens a chat with the number set in the admin, so menu links never hold an old number. */
export const dynamic = "force-dynamic";
export const GET = async () => NextResponse.redirect(waLink(await getDetails()), 307);
