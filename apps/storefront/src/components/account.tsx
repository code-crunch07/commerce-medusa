"use client";
import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from "react";
import { CartError } from "@/lib/cart-api";
import type { Details } from "@/lib/checkout";
import { useShop } from "./shop";

export type Address = Pick<Details, "name" | "tel" | "a1" | "a2" | "lm" | "pin" | "city" | "state"> & { id: string; def: boolean };
export type Customer = { id: string; email: string; name: string; tel: string; gst: string; biz: string; addresses: Address[]; wish: string[] | null; metadata: Record<string, unknown> };
export const tidyAddress = ({ name, tel, a1, a2, lm, pin, city, state }: Address) => ({ name, tel, a1, a2, lm, pin, city, state });
type Me = <T = unknown>(path: string, init?: { method?: string; body?: unknown }) => Promise<T>;
type Account = { customer: Customer | null; ready: boolean; me: Me; refresh: () => Promise<void>; enter: (action: "login" | "signup" | "reset" | "session", b: Record<string, string>) => Promise<void>; leave: () => Promise<void> };
const Ctx = createContext<Account | null>(null);
export const useAccount = () => useContext(Ctx)!;
/** Only remembers that someone signed in here, so that guests do not cause a needless request. The session itself is in a protected cookie. */
const HINT = "etzin_in";
const hint = { get: () => { try { return localStorage.getItem(HINT); } catch { return null; } }, set: (v: boolean) => { try { if (v) localStorage.setItem(HINT, "1"); else localStorage.removeItem(HINT); } catch { /* private mode */ } } };

/* eslint-disable @typescript-eslint/no-explicit-any */
const tel = (v: string | null) => (v ?? "").replace(/\D/g, "").slice(-10), full = (x: any) => [x.first_name, x.last_name].filter(Boolean).join(" ");
const toCustomer = (c: any): Customer => ({
  id: c.id, email: c.email, name: full(c), tel: tel(c.phone), gst: c.metadata?.gstin ?? "", biz: c.company_name ?? "", metadata: c.metadata ?? {}, wish: Array.isArray(c.metadata?.wishlist) ? c.metadata.wishlist : null,
  addresses: (c.addresses ?? []).sort((a: any, b: any) => (a.created_at < b.created_at ? -1 : 1)).map((a: any) => ({ id: a.id, def: !!a.is_default_shipping, name: full(a), tel: tel(a.phone), a1: a.address_1 ?? "", a2: a.address_2 ?? "", lm: a.metadata?.landmark ?? "", pin: a.postal_code ?? "", city: a.city ?? "", state: a.province ?? "" })),
});
export async function send(url: string, init: { method?: string; body?: unknown } = {}) {
  const r = await fetch(url, { method: init.method ?? (init.body ? "POST" : "GET"), headers: init.body ? { "content-type": "application/json" } : {}, body: init.body ? JSON.stringify(init.body) : undefined });
  const j = await r.json().catch(() => ({}));
  if (!r.ok) throw new CartError(j.message || "Something went wrong. Please try again.", r.status);
  return j;
}

export function AccountProvider({ children }: { children: React.ReactNode }) {
  const { wish, replaceWish, finish } = useShop(), [customer, setCustomer] = useState<Customer | null>(null), [ready, setReady] = useState(false);
  const saved = useRef<string | null>(null), local = useRef(wish); local.current = wish;

  const me = useCallback<Me>(async (path, init) => {
    try { return await send(`/api/me/${path}`, init); } catch (e) { if (e instanceof CartError && e.status === 401) { hint.set(false); setCustomer(null); } throw e; }
  }, []);
  const load = useCallback(async (merge: boolean) => {
    const c = toCustomer((await me<any>("customers/me?fields=*addresses,+metadata")).customer);
    // Signing in joins this device's wishlist with the saved one. After that the saved list is the one that counts.
    const list = merge || !c.wish ? [...new Set([...(c.wish ?? []), ...local.current])] : c.wish;
    saved.current = JSON.stringify(c.wish ?? []); replaceWish(list); setCustomer(c); hint.set(true);
  }, [me, replaceWish]);
  const first = useRef(load); first.current = load;
  useEffect(() => { const google = location.pathname === "/account" && new URLSearchParams(location.search).get("login") === "ok"; if (!hint.get() && !google) return setReady(true); first.current(google).then(() => { if (google) location.replace(new URLSearchParams(location.search).get("next") === "/checkout" ? "/checkout" : "/account"); }, () => {}).finally(() => setReady(true)); }, []);

  const key = JSON.stringify(wish);
  useEffect(() => {
    if (!customer || saved.current === null || saved.current === key) return;
    const t = setTimeout(() => { saved.current = key; me("customers/me", { body: { metadata: { ...customer.metadata, wishlist: JSON.parse(key) } } }).catch(() => {}); }, 600);
    return () => clearTimeout(t);
  }, [key, customer, me]);

  const value = useMemo<Account>(() => ({
    customer, ready, me, refresh: () => load(false),
    // "session" means the server has already signed this browser in.
    enter: async (a, b) => { if (a !== "session") await send(`/api/account/${a}`, { body: b }); await load(true); },
    // The cart and wishlist belong to the account, so they do not stay behind on a shared computer.
    leave: async () => { await send("/api/account/logout", { method: "POST" }); hint.set(false); saved.current = null; setCustomer(null); replaceWish([]); finish(); },
  }), [customer, ready, me, load, replaceWish, finish]);
  return <Ctx.Provider value={value}>{children}</Ctx.Provider>;
}
