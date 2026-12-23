import "server-only";
import type { ReactNode } from "react";
import { StyleSwitch } from "@/components/style/shared";
import { isDemo, type Design } from "./design";
import { getDesign } from "./menus";

type Draw = () => ReactNode | Promise<ReactNode>;
/** Draws the page in the shop design chosen in the admin. The demo website gets all of them, so a visitor can switch without loading the page again. */
export async function byStyle(o: Record<Design["style"], Draw>) {
  if (!isDemo()) return o[(await getDesign()).style]();
  const [classic, jewel, fashion] = await Promise.all([o.classic(), o.jewel(), o.fashion()]);
  return <StyleSwitch classic={classic} jewel={jewel} fashion={fashion} />;
}
