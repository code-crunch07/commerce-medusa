"use client";
import { Fragment, type ReactNode } from "react";
import { arrange } from "@/lib/design";
import { useDesign } from "@/lib/use-design";

/** The homepage sections in the shop's order, or in the order being tried on the demo website or in the admin's preview. */
export function HomeSections({ items }: { items: { key: string; node: ReactNode }[] }) {
  const { home } = useDesign();
  return arrange(items.map((x) => ({ ...x, visible: true })), home).filter((x) => x.visible).map((x) => <Fragment key={x.key}>{x.node}</Fragment>);
}
