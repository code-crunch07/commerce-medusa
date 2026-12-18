"use client";
import { useState } from "react";
import type { Order } from "@/lib/checkout";
import { useFeatures } from "@/lib/features";
import { useShop } from "./shop";
import { Icon } from "./ui";

export function InvoiceButton({ o }: { o: Order }) {
  const f = useFeatures(), { toast } = useShop(), [busy, setBusy] = useState(false);
  if (!f?.invoice || o.test || !o.paid || o.status.canceled) return null;
  return <button className="btn o" disabled={busy} onClick={async () => {
    setBusy(true);
    try {
      const r = await fetch(`/api/invoice/${o.id}`); if (!r.ok) throw new Error((await r.json()).message);
      const a = document.createElement("a"); a.href = URL.createObjectURL(await r.blob()); a.download = /filename="([^"]+)"/.exec(r.headers.get("content-disposition") ?? "")?.[1] ?? "invoice.pdf"; a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 2000);
    } catch (e) { toast((e as Error).message || "We could not download the invoice. Please try again."); }
    setBusy(false);
  }}><Icon n="bill" />{busy ? "Preparing…" : "GST invoice"}</button>;
}
