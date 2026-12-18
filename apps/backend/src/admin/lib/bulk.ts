import { cell } from "./csv"

export type BV = { id: string; option: string; sku: string; price: number | null; mrp: number | null; stock: number | null }
export type BP = { id: string; title: string; thumbnail: string | null; shown: boolean; category: string | null; together: string[]; variants: BV[] }
/** Changes not saved yet. Numbers stay as typed, so half-typed ones are not lost. */
export type VD = { price?: string; mrp?: string; stock?: string }
export type PD = { shown?: boolean; category?: string | null; together?: string[] }
export type Draft = { v: Record<string, VD>; p: Record<string, PD> }
export const KEYS = ["price", "mrp", "stock"] as const, DETAILS = ["shown", "category", "together"] as const
export const text = (n: number | null) => (n === null ? "" : String(n))
/** Empty is null, and anything that is not a plain number is NaN. */
export const num = (s: string) => { const t = s.trim(); return !t ? null : /^\d+(\.\d{1,2})?$/.test(t) ? Number(t) : NaN }
const same = (a: unknown, b: unknown) => JSON.stringify(a) === JSON.stringify(b)
export const value = (d: Draft, v: BV, k: (typeof KEYS)[number]) => d.v[v.id]?.[k] ?? text(v[k])
export const touched = (d: Draft, v: BV, k: (typeof KEYS)[number]) => { const x = d.v[v.id]?.[k]; return x !== undefined && !Object.is(num(x), v[k]) }
export const touchedP = (d: Draft, p: BP, k: (typeof DETAILS)[number]) => { const x = d.p[p.id]?.[k]; return x !== undefined && !same(x, p[k]) }
export const problem = (d: Draft, v: BV) => {
  if (!KEYS.some((k) => touched(d, v, k))) return ""
  const price = num(value(d, v, "price")), mrp = num(value(d, v, "mrp")), stock = num(value(d, v, "stock")), money = touched(d, v, "price") || touched(d, v, "mrp")
  if (money && !(price !== null && price > 0 && price <= 10_000_000)) return "Enter a price"
  if (money && mrp !== null && !(mrp > 0 && mrp <= 10_000_000)) return "Check the MRP"
  if (money && mrp !== null && mrp < price!) return "MRP is lower than the price"
  return stock !== null && !(Number.isInteger(stock) && stock <= 1_000_000) ? "Stock must be a whole number" : ""
}
export const dirty = (d: Draft, p: BP) => DETAILS.some((k) => touchedP(d, p, k)) || p.variants.some((v) => KEYS.some((k) => touched(d, v, k)))
/** What to send for one product: each change with the value it replaces. */
export const change = (d: Draft, p: BP) => ({
  id: p.id, ...Object.fromEntries(DETAILS.filter((k) => touchedP(d, p, k)).map((k) => [k, { from: p[k], to: d.p[p.id][k] }])),
  variants: p.variants.filter((v) => KEYS.some((k) => touched(d, v, k))).map((v) => ({ id: v.id, ...Object.fromEntries(KEYS.filter((k) => touched(d, v, k)).map((k) => [k, { from: v[k], to: num(value(d, v, k)) }])) })),
})
/** The same cells with their old values, to put a save back. */
export const reverse = (d: Draft, p: BP): Draft => ({
  p: { [p.id]: Object.fromEntries(DETAILS.filter((k) => touchedP(d, p, k)).map((k) => [k, p[k]])) },
  v: Object.fromEntries(p.variants.map((v) => [v.id, Object.fromEntries(KEYS.filter((k) => touched(d, v, k)).map((k) => [k, text(v[k])]))])),
})

export type Way = "set" | "up" | "down" | "more" | "less"
export type Round = "whole" | "nine"
const round = (n: number, r: Round) => (r === "nine" ? Math.max(9, Math.round((n - 9) / 10) * 10 + 9) : Math.max(1, Math.round(n)))
export const work = (n: number, way: Way, by: number, r: Round) => (way === "set" ? by : round(way === "up" ? n * (1 + by / 100) : way === "down" ? n * (1 - by / 100) : way === "more" ? n + by : n - by, r))

/* The file for Excel. The last column keeps the values from the day of the download, so only cells that were edited count as a change. */
const HEAD = ["Product", "Option", "SKU", "Price", "MRP", "Stock", "Category", "On website", "Do not edit"]
export const toCsv = (rows: { p: BP; v: BV }[], cat: (id: string | null) => string) => "﻿" + [HEAD.join(","), ...rows.map(({ p, v }) => [p.title, v.option, v.sku, text(v.price), text(v.mrp), text(v.stock), cat(p.category), p.shown ? "Yes" : "No", [v.id, text(v.price), text(v.mrp), text(v.stock), p.category ?? "", p.shown ? "Yes" : "No"].join("|")].map(cell).join(","))].join("\r\n")
export function parseCsv(s: string): string[][] {
  const t = s.replace(/^﻿/, ""), top = t.split(/\r?\n/, 1)[0], sep = [",", ";", "\t"].sort((a, b) => top.split(b).length - top.split(a).length)[0], rows: string[][] = []
  let row: string[] = [], x = "", q = false
  for (let i = 0; i < t.length; i++) {
    const c = t[i]
    if (q) { if (c !== '"') x += c; else if (t[i + 1] === '"') { x += c; i++ } else q = false }
    else if (c === '"' && !x) q = true
    else if (c === sep) { row.push(x); x = "" }
    else if (c === "\n" || c === "\r") { if (c === "\r" && t[i + 1] === "\n") i++; row.push(x); rows.push(row); row = []; x = "" }
    else x += c
  }
  if (x || row.length) { row.push(x); rows.push(row) }
  return rows.filter((r) => r.some((y) => y.trim()))
}
/** Reads an edited file into changes, with a line for everything that could not be read. */
export function fromCsv(s: string, products: BP[], cats: Map<string, string>): { draft: Draft; errors: string[] } {
  const [head = [], ...rows] = parseCsv(s), col = new Map(head.map((h, i) => [h.trim().toLowerCase(), i])), draft: Draft = { v: {}, p: {} }, errors: string[] = [], at = new Map(products.flatMap((p) => p.variants.map((v) => [v.id, { p, v }] as const)))
  if (!col.has("do not edit")) return { draft, errors: ["This file is not from this page. Use Download for Excel first, change that file, and save it as CSV."] }
  const seen = new Set<string>()
  rows.forEach((r, i) => {
    const get = (h: string) => { const n = col.get(h.toLowerCase()); return n === undefined ? null : (r[n] ?? "").trim().replace(/^'/, "") }, old = (get("Do not edit") ?? "").split("|"), hit = at.get(old[0]), where = `Row ${i + 2}${get("Product") ? ` (${get("Product")!.slice(0, 50)})` : ""}`
    const bad = (m: string) => { errors.push(`${where}: ${m}`) }
    if (!hit || old.length !== 6) return bad("this option is not in your shop, or its last column was changed.")
    if (seen.has(old[0])) return bad("this option is in the file twice.")
    seen.add(old[0])
    KEYS.forEach((k, j) => {
      const raw = get({ price: "Price", mrp: "MRP", stock: "Stock" }[k]); if (raw === null) return
      const t = raw.replace(/₹|rs\.?|,|\s/gi, ""), n = num(t), name = { price: "price", mrp: "MRP", stock: "stock" }[k]
      if (Number.isNaN(n)) return bad(`the ${name} "${raw.slice(0, 20)}" is not a number.`)
      if (Object.is(n, num(old[j + 1]))) return
      if (k === "price" && n === null) return bad("the price is empty.")
      ;(draft.v[hit.v.id] ??= {})[k] = text(n)
    })
    const set = <K extends "shown" | "category">(k: K, to: PD[K], what: string) => { const p = (draft.p[hit.p.id] ??= {}); if (p[k] !== undefined && p[k] !== to) bad(`the rows of this product have different values for ${what}.`); else p[k] = to }
    const web = get("On website"); if (web !== null && web.toLowerCase() !== old[5].toLowerCase()) { if (/^(yes|y|true|1)$/i.test(web)) set("shown", true, "On website"); else if (/^(no|n|false|0)$/i.test(web)) set("shown", false, "On website"); else bad("write Yes or No under On website.") }
    const cat = get("Category"); if (cat !== null) { const id = cat ? cats.get(cat.toLowerCase().replace(/\s*>\s*/g, " > ").replace(/\s+/g, " ")) : null; if (id === undefined) bad(`there is no category called "${cat.slice(0, 60)}".`); else if ((id ?? "") !== old[4]) set("category", id, "Category") }
  })
  return { draft, errors }
}
export const merge = (a: Draft, b: Draft): Draft => { const join = <T extends object>(x: Record<string, T>, y: Record<string, T>) => { const o = { ...x }; for (const [k, v] of Object.entries(y)) o[k] = { ...o[k], ...v }; return o }; return { v: join(a.v, b.v), p: join(a.p, b.p) } }
