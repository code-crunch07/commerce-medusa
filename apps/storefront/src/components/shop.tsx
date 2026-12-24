"use client";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from "react";
import { AccountProvider } from "./account";
import * as api from "@/lib/cart-api";
import type { Cart, Line } from "@/lib/cart-api";

type Shop = {
  cart: Cart | null; ready: boolean; busy: boolean; wish: string[]; open: boolean; message: string; removed: Line | null;
  add: (variantId: string, qty?: number) => Promise<boolean>; /** A ring from the ring builder */ addRing: (ring: string) => Promise<boolean>; setQty: (line: Line, qty: number) => Promise<boolean>; undo: () => void;
  code: (code: string, on: boolean) => Promise<boolean>; /** Does something to the cart on the server, then shows the cart again. */ act: (f: (id: string) => Promise<unknown>, create?: boolean) => Promise<boolean>; toggleWish: (id: string) => void; replaceWish: (ids: string[]) => void; toast: (n: React.ReactNode) => void;
  openCart: (from?: HTMLElement | null, message?: string) => void; closeCart: () => void;
  /** forget the cart once it has become an order */ finish: () => void; 
};
const Ctx = createContext<Shop | null>(null);
export const useShop = () => useContext(Ctx)!;
const CART = "etzin_cart", WISH = "etzin_wish";
const read = (k: string) => { try { return localStorage.getItem(k) ?? ""; } catch { return ""; } };
const write = (k: string, v: string) => { try { v ? localStorage.setItem(k, v) : localStorage.removeItem(k); } catch { /* private mode */ } };

/** The cart as it will look after a quantity change, shown at once while Medusa confirms it. */
function withQty(c: Cart, id: string, qty: number): Cart {
  const lines = c.lines.map((l) => (l.id === id ? { ...l, qty } : l)).filter((l) => l.qty > 0), sum = (f: (l: Line) => number) => lines.reduce((s, l) => s + f(l), 0);
  const items = sum((l) => l.price * l.qty), discount = c.items ? Math.round(c.discount * items / c.items * 100) / 100 : 0;
  return { ...c, lines, count: sum((l) => l.qty), items, mrp: sum((l) => l.mrp * l.qty), discount, total: items + (c.gift?.price ?? 0) - discount, cards: sum((l) => (l.card ? l.price * l.qty : 0)), digital: lines.every((l) => l.card) };
}

export function ShopProvider({ children }: { children: React.ReactNode }) {
  const [cart, setCart] = useState<Cart | null>(null), [ready, setReady] = useState(false), [pending, setPending] = useState(0), [wish, setWish] = useState<string[]>([]);
  const [open, setOpen] = useState(false), [message, setMessage] = useState(""), [removed, setRemoved] = useState<Line | null>(null);
  const [note, setNote] = useState<React.ReactNode>(null);
  const timer = useRef<ReturnType<typeof setTimeout>>(undefined), queue = useRef<Promise<unknown>>(Promise.resolve()), from = useRef<HTMLElement | null>(null);
  const waiting = useRef(0), path = usePathname();

  const toast = useCallback((n: React.ReactNode) => { setNote(n); clearTimeout(timer.current); timer.current = setTimeout(() => setNote(null), 3500); }, []);

  useEffect(() => {
    try { setWish(JSON.parse(read(WISH) || "[]")); } catch { /* ignore a damaged list */ }
    // From a cart reminder email: bring back that cart, on this or another device.
    const from = location.pathname === "/cart" ? /^#restore=(cart_[A-Za-z0-9]{20,40})$/.exec(location.hash)?.[1] : undefined;
    if (from) { write(CART, from); history.replaceState(null, "", "/cart"); }
    const load = () => { const id = read(CART); if (!id) { setCart(null); return setReady(true); }
      api.getCart(id).then((c) => {
        // Paid, but the tab closed before the confirmation opened: the order exists, so start a new cart.
        // Checkout itself looks after this when it is the page being opened.
        if (c.done && location.pathname !== "/checkout") { write(CART, ""); setCart(null); } else setCart(c);
      }).catch((e) => { if (e.status === 404) { write(CART, ""); setCart(null); } }).finally(() => setReady(true)); };
    load();
    const sync = (e: StorageEvent) => { if (e.key === CART) load(); if (e.key === WISH) setWish(JSON.parse(e.newValue || "[]")); };
    addEventListener("storage", sync);
    return () => removeEventListener("storage", sync);
  }, []);
  useEffect(() => { setOpen(false); setNote(null); }, [path]);

  /** Cart changes run one after another, so quick clicks cannot overwrite each other. */
  const change = useCallback((f: (id: string) => Promise<Cart>, create = false) => {
    setPending((n) => n + 1); waiting.current++;
    // With more changes queued, the screen already shows a newer state than this answer.
    const show = (c: Cart) => { if (waiting.current === 1) setCart(c); };
    const run = async () => {
      try {
        let id = read(CART);
        if (!id && create) write(CART, (id = await api.createCart()));
        if (!id) return false;
        try { show(await f(id)); } catch (e) {
          // The saved cart no longer exists or was already ordered: start a new one.
          if (!create || !(e instanceof api.CartError) || !(e.status === 404 || /completed/i.test(e.message))) throw e;
          write(CART, (id = await api.createCart())); show(await f(id));
        }
        return true;
      } catch (e) {
        const stock = e instanceof api.CartError && /inventory|stock/i.test(e.message);
        toast(stock ? "That quantity is not in stock." : "We could not update your cart. Check your connection and try again.");
        const id = read(CART); if (id) await api.getCart(id).then(show).catch(() => {});
        return false;
      } finally { waiting.current--; setPending((n) => n - 1); }
    };
    const p = queue.current.then(run); queue.current = p; return p;
  }, [toast]);

  const value = useMemo<Shop>(() => ({
    cart, ready, busy: pending > 0, wish, open, message, removed, toast,
    add: (v, q = 1) => { setRemoved(null); return change((id) => api.addLine(id, v, q), true); },
    addRing: (r) => { setRemoved(null); return change((id) => api.addRing(id, r), true); },
    setQty: (l, q) => {
      setMessage(""); setRemoved(q < 1 && !l.card ? l : null);
      setCart((c) => c && withQty(c, l.id, Math.min(99, q)));
      return change((id) => (q < 1 ? api.removeLine(id, l.id) : api.setLine(id, l.id, Math.min(99, q))));
    },
    undo: () => { const l = removed; setRemoved(null); if (l) change((id) => (l.ring ? api.addRing(id, l.ring) : api.addLine(id, l.variantId, l.qty)), true); },
    code: async (code, on) => {
      let ok = false;
      await change(async (id) => { const c = await api.setCode(id, code, on); ok = on ? c.code === code : !c.code; return c; });
      return ok;
    },
    act: (f, create) => change(async (id) => { await f(id); return api.getCart(id); }, create),
    toggleWish: (id) => {
      const had = wish.includes(id), next = had ? wish.filter((x) => x !== id) : [...wish, id];
      setWish(next); write(WISH, JSON.stringify(next));
      toast(had ? "Removed from wishlist" : <>Saved to wishlist <Link href="/wishlist">View</Link></>);
    },
    replaceWish: (ids) => { setWish(ids); write(WISH, JSON.stringify(ids)); },
    openCart: (el, m = "") => { from.current = el ?? null; setMessage(m); setRemoved(null); setNote(null); setOpen(true); },
    finish: () => { write(CART, ""); setCart(null); },
    closeCart: () => { setOpen(false); from.current?.focus({ preventScroll: true }); },
  }), [cart, ready, pending, wish, open, message, removed, change, toast]);

  return <Ctx.Provider value={value}><AccountProvider>{children}</AccountProvider><div id="t" role="status" hidden={!note}>{note}</div></Ctx.Provider>;
}

/** Keeps keyboard focus inside an open panel, closes it on Escape and stops the page behind from scrolling. */
export function usePanel(open: boolean, close: () => void) {
  const ref = useRef<HTMLDivElement>(null), cb = useRef(close); cb.current = close;
  useEffect(() => {
    if (!open) return;
    const el = ref.current!, list = () => [...el.querySelectorAll<HTMLElement>("a[href],button:not(:disabled),summary,input")].filter((x) => x.offsetParent && x.tabIndex >= 0);
    document.body.style.overflow = "hidden"; el.querySelector<HTMLElement>(".x")?.focus();
    const key = (e: KeyboardEvent) => {
      if (e.key === "Escape") cb.current();
      if (e.key !== "Tab") return;
      const l = list(), a = document.activeElement;
      if (e.shiftKey && a === l[0]) { e.preventDefault(); l.at(-1)?.focus(); } else if (!e.shiftKey && a === l.at(-1)) { e.preventDefault(); l[0]?.focus(); }
    };
    addEventListener("keydown", key);
    return () => { document.body.style.overflow = ""; removeEventListener("keydown", key); };
  }, [open]);
  return ref;
}
