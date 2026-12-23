import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { RingBuilder } from "@/components/style/ring-builder";
import { one, type Params } from "@/lib/listing";
import { getDetails } from "@/lib/menus";
import { LIST, readRing } from "@/lib/ring";

export const metadata: Metadata = { title: "Build your ring", description: "Choose the setting, the diamond and the gold, turn your ring around and see its price.", alternates: { canonical: "/build" } };
export default async function Page({ searchParams }: { searchParams: Promise<Params> }) {
  const g = await searchParams, shape = one(g.shape); if (!(await getDetails()).ring) notFound();
  return <RingBuilder key={shape} start={readRing(one(g.ring)) ?? (LIST.shape.includes(shape) ? { shape } : null)} />;
}
