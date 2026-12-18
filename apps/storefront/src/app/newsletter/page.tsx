import { NewsletterPage } from "@/components/newsletter-page";
export const metadata = { title: "Newsletter", robots: { index: false }, referrer: "no-referrer" as const };
export default function Page() { return <NewsletterPage />; }
