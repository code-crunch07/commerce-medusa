export const KARATS = ["24", "22", "18", "14", "9"] as const
export type Karat = (typeof KARATS)[number]
export type Rates = Record<Karat, number>
export type Draft = Record<Karat, string>
export const rupees = (n: number | null) => (n === null ? "No price" : `₹${n.toLocaleString("en-IN", { maximumFractionDigits: 2 })}`)
/** Only digits and one dot, as typed. */
export const digits = (s: string) => s.replace(/[^\d.]/g, "").replace(/(\..*)\./g, "$1")
/** The rates of the other purities, from the share of gold in each. */
export const fromPure = (typed: string): Draft => { const n = Number(typed); return Object.fromEntries(KARATS.map((k) => [k, k === "24" ? typed : n > 0 ? String(Math.round((n * Number(k)) / 24)) : ""])) as Draft }
export const toDraft = (r: Partial<Rates> | null | undefined): Draft => Object.fromEntries(KARATS.map((k) => [k, r?.[k] ? String(r[k]) : ""])) as Draft
export const toRates = (d: Draft): Rates => Object.fromEntries(KARATS.map((k) => [k, Number(d[k])])) as Rates
