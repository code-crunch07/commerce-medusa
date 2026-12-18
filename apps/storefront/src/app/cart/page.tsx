import { CartPage } from "@/components/cart-page";
import { byRank, getCatalogue, sellable, toCard } from "@/lib/catalogue";
export const metadata = { title: "Cart", robots: { index: false } };
export default async function Page() { return <CartPage popular={(await getCatalogue()).products.filter((p) => p.rank && sellable(p)).sort(byRank).slice(0, 4).map(toCard)} />; }
