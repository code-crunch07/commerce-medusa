"use client";
import { rs } from "@/lib/format";
import { usePin } from "../product-view";

export function PinCheck() {
  const { pin, pinBad, checkPin } = usePin();
  return <div className="x-opt"><div className="x-lg"><label htmlFor="pin">Check delivery</label></div><form className="x-pin" onSubmit={(e) => { e.preventDefault(); void checkPin(String(new FormData(e.currentTarget).get("pin")).trim()); }}><input id="pin" name="pin" inputMode="numeric" maxLength={6} placeholder="Your PIN code" autoComplete="postal-code" /><button>Check</button></form><p className={pinBad ? "x-err" : "x-tax"} role="status" style={{ marginTop: 8 }}>{pin}</p></div>;
}
const SHADES = ["#e3ad55", "#8c1a0c", "#c98f7c", "#2b0a06"];
/** What a price is made of, as one bar and a list. */
export const Split = ({ parts }: { parts: [string, number][] }) => <><div className="x-split" aria-hidden="true">{parts.map(([t, n], i) => <i key={t} style={{ background: SHADES[i], flex: `${n} 1 0` }} />)}</div>
  <div className="x-key">{parts.map(([t, n], i) => <span key={t} style={{ "--b": SHADES[i] } as React.CSSProperties}>{t}<b>{rs(n)}</b></span>)}</div></>;
