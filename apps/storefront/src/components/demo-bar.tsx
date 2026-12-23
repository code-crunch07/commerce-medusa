"use client";
import { usePathname } from "next/navigation";
import { useContext } from "react";
import { CARRY, changes, type DemoShop } from "@/lib/design";
import { Base, useDesign } from "@/lib/use-design";

/** Pages every shop has. Products and categories differ, so from those the other shop opens on its homepage. */
const SHARED = ["/products", "/deals", "/new", "/cart", "/wishlist"];
/** Links to the other demo shops. What the visitor changed in the design goes along. */
export function ShopLinks({ shops }: { shops: DemoShop[] }) {
  const d = useDesign(), base = useContext(Base), path = usePathname(), look = changes(d, base);
  return <ul className="dbl">{shops.map((s) => <li key={s.url}><a href={`${s.url}${SHARED.includes(path) ? path : "/"}${look ? `?${CARRY}=${look}` : ""}`} aria-current={s.here || undefined} onClick={(e) => s.here && e.preventDefault()}>{s.name}</a></li>)}</ul>;
}
/** The strip above the demo website for changing between electronics, jewellery and fashion. */
export const DemoBar = ({ shops }: { shops: DemoShop[] }) => <nav className="dbar" aria-label="Demo shops"><span>Demo shop</span><ShopLinks shops={shops} /></nav>;
