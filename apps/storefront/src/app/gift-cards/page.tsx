import type { Metadata } from "next";
import { GiftCards } from "@/components/gift-cards";

export const metadata: Metadata = { title: "Gift cards", description: "Send a gift card by email, or check what is left on one.", alternates: { canonical: "/gift-cards" } };
export default function Page() { return <GiftCards />; }
