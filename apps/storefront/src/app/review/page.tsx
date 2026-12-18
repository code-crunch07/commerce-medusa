import { ReviewPage } from "@/components/review-page";
export const metadata = { title: "Review your order", robots: { index: false }, referrer: "no-referrer" as const };
export default function Page() { return <ReviewPage />; }
