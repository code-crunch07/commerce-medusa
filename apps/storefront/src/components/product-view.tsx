"use client";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { rs, sized } from "@/lib/format";
import type { CardProduct, Together, Variant } from "@/lib/types";
import { WishButton } from "./card";
import { call } from "@/lib/cart-api";
import { useFeatures } from "@/lib/features";
import { track } from "@/lib/track";
import { CompareButton } from "./compare";
import { useDesign } from "@/lib/use-design";
import { useShop } from "./shop";
import { Stars } from "./stars";
import { StockAlert } from "./stock-alert";
import { BoughtTogether } from "./together";
import { follow, Icon, Photo } from "./ui";
import { AskUs, ShopName, useDetails, useKind } from "./details";

type Props = { card: CardProduct; images: string[]; variants: Variant[]; start: number; type: string; typeHref: string; chips: string[]; warranty: string; amazon: string; hasBox: boolean; hasChart: boolean; together: Together[]; keys?: string[] };
/** Colours of the dots beside metal and colour names. The first match wins. */
const METALS: [RegExp, string][] = [[/rose/i, "#E0A08A"], [/white|silver|platinum/i, "#D9DADD"], [/gold/i, "#DDAE4E"]];
const COLOURS: [RegExp, string][] = [[/navy/i, "#27355A"], [/indigo/i, "#2C3F73"], [/teal/i, "#17686B"], [/maroon|wine|burgundy/i, "#74253A"], [/rust|brick/i, "#B4512F"], [/mustard/i, "#D09A35"], [/olive/i, "#7B7F55"], [/sage|mint/i, "#9DB19A"], [/coral|peach/i, "#DF7B63"], [/khaki|beige|sand|natural/i, "#C9B38C"], [/cream|ivory|off.?white/i, "#F1E8D6"], [/white/i, "#FFFFFF"], [/black/i, "#26262A"], [/gr[ea]y/i, "#A9AAAD"], [/pink/i, "#D9688F"], [/red/i, "#A3172B"], [/yellow/i, "#EFC04F"], [/orange/i, "#E08A3C"], [/purple|lavender/i, "#7A5A9A"], [/brown|tan/i, "#7A5236"], [/green/i, "#4C6B54"], [/blue/i, "#6F96BF"]];
export const dot = (k: string, v: string) => ({ Metal: METALS, Colour: COLOURS })[k]?.find(([r]) => r.test(v))?.[1];

/** Asks the courier about a pincode, when one is connected. */
export function usePin() {
  const [pin, setPin] = useState(""), [pinBad, setPinBad] = useState(false), features = useFeatures();
  const checkPin = async (code: string) => {
    const usual = "Usually arrives in 1 to 5 business days.";
    if (!/^[1-9]\d{5}$/.test(code)) { setPinBad(true); return setPin("Enter a valid 6-digit pincode."); }
    setPinBad(false); if (!features?.delivery) return setPin(`${usual} We cannot check each pincode here yet.`);
    setPin("Checking…"); const { delivery: d } = await call(`/store/delivery?pin=${code}`).catch(() => ({ delivery: null }));
    setPinBad(d?.served === false); setPin(!d ? `${usual} We could not check this pincode just now.` : !d.served ? `Our courier does not deliver to ${code}. Message us and we will look for another way.` : d.days ? `We deliver to ${code}. The courier takes about ${d.days} day${d.days === 1 ? "" : "s"} after we ship.` : `We deliver to ${code}. ${usual}`);
  };
  return { pin, pinBad, checkPin };
}
/** The option names a customer can choose from, and the closest variant when one of them changes. */
export const choices = (variants: Variant[]) => [...new Set(variants.flatMap((x) => Object.keys(x.attrs)))].filter((k) => new Set(variants.map((x) => x.attrs[k]).filter(Boolean)).size > 1);
export function closest(variants: Variant[], keys: string[], sel: number, k: string, val: string) {
  let best = sel, score = -1;
  variants.forEach((x, i) => { if (x.attrs[k] !== val) return; const s = keys.filter((j) => j !== k && (x.attrs[j] || "") === (variants[sel].attrs[j] || "")).length; if (s > score) { score = s; best = i; } });
  return best;
}

export function ProductView({ card: p, images, variants, start, type, typeHref, chips, warranty, amazon, hasBox, hasChart, together, keys: features0 = [] }: Props) {
  const design = useDesign(), { add, openCart, toast } = useShop(), router = useRouter(), kind = useKind(), { visits } = useDetails(), LABEL = kind.labels;
  const [sel, setSel] = useState(start), [qty, setQty] = useState(1), [gi, setGi] = useState(0), [own, setOwn] = useState<string | null>(null), [busy, setBusy] = useState(false), [bar, setBar] = useState(false);
  const { pin, pinBad, checkPin } = usePin();
  const v = variants[sel], keys = choices(variants);
  // A ring or a shirt in the wrong size comes back, so the customer picks the size: it is never chosen for them.
  const sizeKey = keys.find((k) => kind.sizes.includes(k)), [sized0, setSized] = useState(false), [ask, setAsk] = useState(false), noSize = !!sizeKey && !sized0;
  const off = v.mrp > v.price ? Math.round((1 - v.price / v.mrp) * 100) : 0, photo = own ?? images[gi] ?? null, many = images.length > 1, several = variants.length > 1;
  const dialog = useRef<HTMLDialogElement>(null), buy = useRef<HTMLDivElement>(null), anchors = useRef<HTMLElement>(null), thumbs = useRef<HTMLDivElement>(null), x0 = useRef<number | null>(null);
  // Square-ish photos fill the box. Very wide or tall ones are shown whole, so the product is never cut off.
  const [whole, setWhole] = useState(false), zoom = useRef<HTMLButtonElement>(null);
  const fit = () => { const im = zoom.current?.querySelector("img"); if (im?.naturalWidth) { const r = im.naturalWidth / im.naturalHeight; setWhole(r > 1.25 || r < 0.8); } };
  useEffect(fit, [photo]);
  const show = (i: number) => { setOwn(null); setGi((i + images.length) % images.length); };
  const first = useRef({ id: p.id, name: p.name, price: variants[start].price }); useEffect(() => { const t = setTimeout(() => track("view_item", [first.current]), 1200); return () => clearTimeout(t); }, []);
  useEffect(() => { document.body.classList.add("hs"); return () => document.body.classList.remove("hs"); }, []);
  useEffect(() => { const b = thumbs.current, t = b?.children[gi] as HTMLElement | undefined; if (b && t) { b.scrollTop = t.offsetTop - b.offsetTop - b.clientHeight / 2; b.scrollLeft = t.offsetLeft - b.offsetLeft - b.clientWidth / 2; } }, [gi]);
  useEffect(() => { const o = new IntersectionObserver(([e]) => setBar(!e.isIntersecting && e.boundingClientRect.top < 0)); o.observe(buy.current!); return () => o.disconnect(); }, []);
  const choose = (k: string, val: string) => {
    if (k === sizeKey) { setSized(true); setAsk(false); }
    const best = closest(variants, keys, sel, k, val);
    setSel(best); const im = variants[best].image; if (im) { const i = images.indexOf(im); if (i >= 0) show(i); else setOwn(im); }
  };
  const addNow = async (from: HTMLElement | null, then?: string) => {
    if (noSize) { setAsk(true); const b = document.querySelector<HTMLElement>("#op .szs .opt"); b?.scrollIntoView({ block: "center" }); return b?.focus({ preventScroll: true }); }
    setBusy(true); const ok = await add(v.id, qty); setBusy(false);
    if (ok) track("add_to_cart", [{ id: p.id, name: p.name, price: v.price, qty }]);
    if (ok) then ? router.push(then) : openCart(from, "Added to your cart");
  };
  const swipe = { onTouchStart: (e: React.TouchEvent) => { x0.current = e.touches.length === 1 ? e.touches[0].clientX : null; }, onTouchEnd: (e: React.TouchEvent) => { if (x0.current === null) return; const d = e.changedTouches[0].clientX - x0.current; if (Math.abs(d) > 45 && many) show(gi + (d < 0 ? 1 : -1)); x0.current = null; } };
  const arrows = many && <><button className="ga1" aria-label="Previous photo" onClick={() => show(gi - 1)}><Icon n="left" /></button><button className="ga1 nx" aria-label="Next photo" onClick={() => show(gi + 1)}><Icon n="right" /></button></>;
  const jump = (id: string) => (e: React.MouseEvent) => { e.preventDefault(); const t = document.getElementById(id)!; scrollTo({ top: t.getBoundingClientRect().top + scrollY - document.getElementById("hdr")!.offsetHeight - anchors.current!.offsetHeight - 16, behavior: matchMedia("(prefers-reduced-motion:reduce)").matches ? "auto" : "smooth" }); };
  const share = async () => { try { if (navigator.share) await navigator.share({ title: p.name, url: location.href }); else { await navigator.clipboard.writeText(location.href); toast("Link copied"); } } catch (e) { if ((e as Error).name !== "AbortError") toast("Copy the link from your address bar"); } };
  const no = v.soldOut || busy, label = v.soldOut ? "Out of stock" : "Add to cart";
  return <>
    <div className="w px">
      <div className="ga">
        {many && <div className="tv" ref={thumbs}>{images.map((g, i) => <button key={g} aria-label={`Photo ${i + 1}`} aria-pressed={!own && gi === i} onClick={() => show(i)}><Photo src={sized(g, 128)} /></button>)}</div>}
        <div className="main" id="mn" {...swipe}>{photo ? <><button id="zm" ref={zoom} className={`hzm${whole ? " whole" : ""}`} onPointerEnter={follow} onPointerMove={follow} onLoadCapture={fit} aria-label="Enlarge photo" onClick={() => dialog.current?.showModal()}><Photo src={photo} alt={p.name} eager /><span><Icon n="zoom" /></span></button>{arrows}{many && <span className="gc">{own ? "Selected option" : `${gi + 1} of ${images.length}`}</span>}</> : <Photo src={null} />}{off > 0 && <span className="off">{off}% off</span>}</div>
        {/* Every photo at once, on computers. A new option's own photo comes first. */}
        {design.page === "gallery" && many && <div className="gal">{[...(own ? [own] : []), ...images].map((g, i) => <button key={g} aria-label={`Enlarge photo ${i + 1}`} onClick={() => { if (own && !i) setOwn(own); else show(i - (own ? 1 : 0)); dialog.current?.showModal(); }}><Photo src={sized(g, 828)} alt={i ? "" : p.name} eager={i < 2} /></button>)}</div>}
      </div>
      <div className="bx"><div className="pva">
        <Link className="sc" href={typeHref}>{type}</Link><h1>{p.name}</h1>{p.rating && <a className="rvj" href="#rv"><Stars n={p.rating.average} count={p.rating.count} /></a>}{chips.length > 0 && <ul className="sp2">{chips.map((x) => <li key={x}>{x}</li>)}</ul>}
        <div className="pl"><span className="price">{rs(v.price)}</span>{off > 0 && <><s style={{ margin: 0 }}>{rs(v.mrp)}</s><span className="sv">Save {rs(v.mrp - v.price)}</span></>}</div><p className="mut" style={{ fontSize: 14 }}>Inclusive of all taxes</p>
        {features0.length > 1 && <ul className="kf" aria-label="Key features">{features0.map((k) => <li key={k}><Icon n="ok" />{k}</li>)}</ul>}
        <div id="op">{keys.map((k) => { const size = k === sizeKey, cur = size && noSize ? "" : v.attrs[k] || ""; return <div key={k} style={{ display: "contents" }}><span className="lb">{LABEL[k] ?? k}: <span>{cur || "Choose one"}</span></span>{size && (hasChart ? <a className="lk szg" href="#szc" onClick={jump("szc")}>Size chart</a> : k !== "Bangle size" && kind.sizeGuide && <Link className="lk szg" href={`/guides/${kind.sizeGuide}`}>Find my size</Link>)}<div className={`row${size ? " szs" : ""}`} style={{ gap: 8 }} role="group" aria-label={LABEL[k] ?? k}>{[...new Set(variants.map((x) => x.attrs[k]).filter(Boolean))].map((val) => { const ok = variants.some((x) => x.attrs[k] === val && keys.every((j) => j === k || (x.attrs[j] || "") === (v.attrs[j] || ""))), price = keys.length === 1 && variants.find((x) => x.attrs[k] === val)?.price; return <button key={val} className={`opt ${ok ? "" : "na"}`} aria-pressed={val === cur} onClick={() => choose(k, val)}>{dot(k, val) && <i className="dot" style={{ background: dot(k, val) }} />}{val}{price ? <small>{rs(price)}</small> : null}</button>; })}</div>{size && ask && <p className="err" role="alert">Choose your {k.toLowerCase()} first.</p>}</div>; })}</div>
        </div><div className="pvb">
        <div className={`stock ${v.soldOut ? "no" : ""}`}>{v.soldOut ? "Out of stock" : "In stock"}</div>
        <div className="buy" ref={buy}><div className="qty"><button aria-label="Decrease quantity" onClick={() => setQty(Math.max(1, qty - 1))}>−</button><output>{qty}</output><button aria-label="Increase quantity" onClick={() => setQty(Math.min(99, qty + 1))}>+</button></div><button className="btn p" disabled={no} onClick={(e) => addNow(e.currentTarget)}><Icon n="cart" />{label}</button><button className="btn g" disabled={no} onClick={() => addNow(null, "/checkout")}>Buy now</button></div>
        {v.soldOut && <StockAlert variantId={v.id} name={p.name} />}
        <div className="sl"><WishButton p={p} text /><CompareButton id={p.id} name={p.name} /><button className="lk" onClick={share}>Share</button>{amazon && <a className="mut" href={amazon} target="_blank" rel="noopener">Also on Amazon</a>}</div>
        <div className="dv"><form onSubmit={(e) => { e.preventDefault(); checkPin(String(new FormData(e.currentTarget).get("pin")).trim()); }}><label htmlFor="pin"><Icon n="truck" />Delivery to your pincode</label><div className="pin"><input id="pin" name="pin" inputMode="numeric" maxLength={6} placeholder="6-digit pincode" autoComplete="postal-code" /><button className="btn o">Check</button></div><p id="pm" role="status" style={pinBad ? { color: "var(--error)" } : undefined}>{pin || "Usually arrives in 1 to 5 business days."}</p></form>
          <ul><li><Icon n="back" /><span><b>7-day returns</b><Link href="/help/returns">How it works</Link></span></li><li><Icon n="shield" /><span><b>{warranty ? warranty[0].toUpperCase() + warranty.slice(1) : kind.noWarranty}</b>From <ShopName /></span></li><li><Icon n="bill" /><span><b>GST invoice</b>Add GSTIN at checkout</span></li><li><Icon n="lock" /><span><b>Secure payment</b>UPI, cards, net banking</span></li></ul></div>
        {visits && <Link className="ask" href={`/visit?product=${p.handle}`}><Icon n="cal" /><span><b>See it before you buy</b>Book a visit or a video call</span><Icon n="right" /></Link>}
        <AskUs ask={`I have a question about: ${p.name}`} title={kind.ask.product[0]} text={kind.ask.product[1]} />
      </div></div>
    </div>
    {together.length > 0 && !v.soldOut && !noSize && <BoughtTogether main={{ id: p.id, name: p.name, image: photo, variantId: v.id, label: several ? Object.values(v.attrs).filter(Boolean).join(", ") : "", price: v.price }} items={together} />}
    <nav className={`an${bar ? " on" : ""}`} id="an" ref={anchors} aria-label="On this page"><div className="w">{[["ov", "Overview"], ["spx", kind.specs], ...(hasChart ? [["szc", "Size chart"]] : []), ...(hasBox ? [["bxx", kind.box]] : []), ["qa", "Questions"], ["rv", "Reviews"]].map(([id, t]) => <a key={id} href={`#${id}`} onClick={jump(id)}>{t}</a>)}<div className="anb"><span>{p.name}</span><b className="price">{rs(v.price)}</b><button className="btn p" disabled={no} onClick={(e) => addNow(e.currentTarget)}>{label}</button></div></div></nav>
    <div className="stick"><span className="price">{rs(v.price)}</span><button className="btn p" disabled={no} onClick={(e) => addNow(e.currentTarget)}>{label}</button></div>
    <dialog id="lb" ref={dialog} aria-label={`Photos of ${p.name}`} {...swipe} onClick={(e) => e.target === e.currentTarget && e.currentTarget.close()} onKeyDown={(e) => { if (!many) return; if (e.key === "ArrowRight") show(gi + 1); if (e.key === "ArrowLeft") show(gi - 1); }}><button className="x" aria-label="Close photos" onClick={() => dialog.current?.close()}><Icon n="x" /></button>{arrows}{photo && <Photo src={sized(photo, 1200)} alt={p.name} />}</dialog>
  </>;
}
