import Link from "next/link";
import { isDemo } from "@/lib/design";
import { CheckoutPage } from "@/components/checkout-page";
export const metadata = { title: "Checkout", robots: { index: false } };
/** The demo website shows real products, so orders stop here: nobody should pay while trying designs. */
export default function Page() {
  return isDemo() ? <div className="w dmo"><h1>This Is a Demo Shop</h1><p>Checkout is switched off here, so no order is placed and nothing is charged.</p><Link className="btn p" href="/products">Keep browsing</Link></div> : <CheckoutPage />;
}
