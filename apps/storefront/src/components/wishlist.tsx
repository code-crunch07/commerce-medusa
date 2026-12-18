"use client";
import Link from "next/link";
import { useFeatures } from "@/lib/features";
import { useAccount } from "./account";
import { Card } from "./card";
import { useSaved } from "./home-parts";
import { useShop } from "./shop";
import { Icon } from "./ui";
export function Wishlist() {
  const { wish } = useShop(), l = useSaved(wish);
  if (!l || !l.length) return <div className="w ec"><span><Icon n="heart" /></span><h1>Your wishlist is empty</h1><p>Tap the heart on any product to save it here.</p><div className="row"><Link className="btn p" href="/products">Shop all products</Link></div></div>;
  return <div className="w page"><h1>Wishlist</h1><PriceNote /><div className="grid g5">{l.filter((p) => wish.includes(p.id)).map((p) => <Card key={p.id} p={p} />)}</div></div>;
}
/** Says whether this list is watched for price drops. */
function PriceNote() {
  const { customer, ready } = useAccount(), prices = useFeatures()?.prices;
  if (!prices || !ready) return <div style={{ height: 24 }} />;
  return <p className="mut" style={{ margin: "6px 0 24px" }}>{customer ? (customer.metadata?.price_alerts === "off" ? "Price drop emails are off for your account." : `We email you at ${customer.email} when a product here gets cheaper.`) : <><Link className="lk" href="/account">Log in</Link> to save this list and hear when a product here gets cheaper.</>}</p>;
}
