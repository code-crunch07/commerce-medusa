import { OrderPage } from "@/components/order-page";
export const metadata = { title: "Your order", robots: { index: false }, referrer: "no-referrer" as const };
export default async function Page({ params }: { params: Promise<{ id: string }> }) { return <OrderPage id={(await params).id} />; }
