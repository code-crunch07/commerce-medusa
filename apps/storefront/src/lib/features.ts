import { useEffect, useState } from "react";
import { call } from "./cart-api";

export type Features = { emails: boolean; google: boolean; otp: boolean; ga4: string | null; meta: string | null; clarity: string | null; delivery: boolean; invoice: boolean; reminders: boolean; points: { rate: number; min: number; share: number } | null; prices: boolean; merchant: boolean; /** Gift wrap and its price; the note is free */ gift: { price: number } | null; cards: { amounts: number[]; min: number; max: number; months: number } | null; hidden: boolean };
const NONE: Features = { emails: false, google: false, otp: false, ga4: null, meta: null, clarity: null, delivery: false, invoice: false, reminders: false, points: null, prices: false, merchant: false, gift: null, cards: null, hidden: true };
let known: Promise<Features> | null = null;
/** What is really connected in the admin. null while we are still finding out. */
export function useFeatures() {
  const [f, setF] = useState<Features | null>(null);
  useEffect(() => { known ??= call("/store/features").then((x) => ({ ...NONE, ...x })).catch(() => { known = null; return NONE; }); known.then(setF); }, []);
  return f;
}
export function useEmails() { const f = useFeatures(); return f && f.emails; }
