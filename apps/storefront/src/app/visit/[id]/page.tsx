import { VisitDone } from "@/components/visit";
export const metadata = { title: "Your booking", robots: { index: false }, referrer: "no-referrer" as const };
export default async function Page({ params }: { params: Promise<{ id: string }> }) { return <VisitDone id={(await params).id} />; }
