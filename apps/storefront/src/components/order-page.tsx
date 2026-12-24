"use client";
import Link from "next/link";
import { useEffect, useState } from "react";
import { getOrder, type Order } from "@/lib/checkout";
import { useEmails } from "@/lib/features";
import { codeName, rs } from "@/lib/format";
import { Steps } from "./cart-parts";
import { GiftNote, OrderCards } from "./gift-cards";
import { InvoiceButton } from "./invoice";
import { Lines } from "./checkout-page";
import { Icon } from "./ui";
import { WaLink } from "./details";

export function OrderPage({ id }: { id: string }) {
  const [o, setO] = useState<Order | null>(null), [bad, setBad] = useState(false), emails = useEmails();
  useEffect(() => { getOrder(id).then(setO, () => setBad(true)); }, [id]);
  if (bad) return <div className="w empty"><h1>We can’t show this order</h1><p style={{ marginTop: 10 }}>Check the link, or send us your order number and we will look it up.</p><div className="row"><Link className="btn p" href="/contact">Contact us</Link></div></div>;
  if (!o) return <div className="w ch" style={{ minHeight: "60vh" }}><Steps n={3} /><p className="mut" role="status">Loading your order…</p></div>;
  return <><div className="w ch"><Steps n={3} /></div><div className="w dn2">
    <div className="dh2"><span><Icon n="ok" /></span><div><h1>Thank you{o.first ? `, ${o.first}` : ""}</h1><p>{o.test ? "This is a test order. No payment was taken." : o.paid ? "Your payment is complete and your order is placed." : "Your order is placed."}</p><p>Order number: <b>{o.number}</b></p></div></div>
    {o.cards && <OrderCards id={o.id} />}
    <div className="dg2">{!o.digital && <div className="box"><h2>What happens next</h2><ol className="nx2"><li><b>Keep your order number</b>{emails ? `We are sending a confirmation to ${o.email}.` : "Save this page or note the number above."}</li><li><b>Packing</b>We check and pack your order.</li><li><b>Delivery</b>Orders usually arrive in 1 to 5 business days.</li></ol></div>}
      <div className="box"><h2>{o.digital ? "Your details" : "Delivering to"}</h2><p>{o.address.map((x, i) => <span key={i} style={{ display: "block" }}>{x}</span>)}</p><p className="mut" style={{ marginTop: 8 }}>{o.phone.replace(/^(\+91)(\d{5})/, "$1 $2 ")}<br />{o.email}</p>{o.gstin && <p className="mut" style={{ marginTop: 8 }}>GST invoice: {o.business}, {o.gstin}</p>}</div></div>
    <div className="box"><h2>Your order</h2><Lines l={o.lines} /><GiftNote g={o.gift} /><div className="sumx">{o.discount > 0 && <div className="r gn"><span>{codeName(o.code)}</span><span>−{rs(o.discount)}</span></div>}{o.gift && <div className="r"><span>{o.gift.wrap ? "Gift wrap" : "Gift note"}</span><span>{o.gift.price ? rs(o.gift.price) : "Free"}</span></div>}{!o.digital && <div className="r"><span>Shipping</span><span>{o.shipping ? rs(o.shipping) : "Free"}</span></div>}{o.card > 0 && <div className="r gn"><span>Gift card</span><span>−{rs(o.card)}</span></div>}<div className="r tot"><span>{o.test ? "Total (not charged)" : "Total"}</span><span className="price">{rs(o.total)}</span></div></div></div>
    <div className="row"><Link className="btn p" href="/products">Keep shopping</Link>{!o.digital && <Link className="btn o" href={`/track?order=${o.number}`}>Track order</Link>}<InvoiceButton o={o} /><WaLink className="btn o" text={`I have a question about order ${o.number}.`}>Ask about this order</WaLink></div></div></>;
}
