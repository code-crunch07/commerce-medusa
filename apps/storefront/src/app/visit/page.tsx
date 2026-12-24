import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { VisitPage } from "@/components/visit";
import { getCatalogue } from "@/lib/catalogue";
import { one, type Params } from "@/lib/listing";
import { getDetails } from "@/lib/menus";

export const metadata: Metadata = { title: "Book a visit or video call", description: "Choose a day and a time to meet us in the shop or on a video call.", alternates: { canonical: "/visit" } };
export default async function Page({ searchParams }: { searchParams: Promise<Params> }) {
  if (!(await getDetails()).visits) notFound();
  const handle = one((await searchParams).product), p = handle ? (await getCatalogue()).products.find((x) => x.handle === handle) : undefined;
  return <VisitPage product={p ? { handle: p.handle, name: p.name, image: p.image } : null} />;
}
