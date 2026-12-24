import type { MedusaContainer } from "@medusajs/framework/types";
import { isGift, isGiftCard } from "./gift";
import { ContainerRegistrationKeys } from "@medusajs/framework/utils";
import { getOrderDetailWorkflow } from "@medusajs/medusa/core-flows";
import PDFDocument from "pdfkit";
import { extras, isDuplicate } from "./extras";
import { integration } from "./integrations";
import { addressLines, option } from "./order-text";

/** GST state codes, for the place of supply. */
export const CODES: Record<string, string> = { "Jammu and Kashmir": "01", "Himachal Pradesh": "02", Punjab: "03", Chandigarh: "04", Uttarakhand: "05", Haryana: "06", Delhi: "07", Rajasthan: "08", "Uttar Pradesh": "09", Bihar: "10", Sikkim: "11", "Arunachal Pradesh": "12", Nagaland: "13", Manipur: "14", Mizoram: "15", Tripura: "16", Meghalaya: "17", Assam: "18", "West Bengal": "19", Jharkhand: "20", Odisha: "21", Chhattisgarh: "22", "Madhya Pradesh": "23", Gujarat: "24", "Dadra and Nagar Haveli and Daman and Diu": "26", Maharashtra: "27", Karnataka: "29", Goa: "30", Lakshadweep: "31", Kerala: "32", "Tamil Nadu": "33", Puducherry: "34", "Andaman and Nicobar Islands": "35", Telangana: "36", "Andhra Pradesh": "37", Ladakh: "38" };
export type Seller = { legal_name: string; gstin: string; address: string; hsn: string; prefix: string };
export type Line = { name: string; hsn: string; qty: number; taxable: number; rate: number; tax: number; total: number };
const round = (n: number) => Math.round(n * 100) / 100, money = (n: number) => n.toLocaleString("en-IN", { minimumFractionDigits: 2, maximumFractionDigits: 2 });
/** April to March, on Indian time: "2627". */
export const financialYear = (d: Date) => { const x = new Date(+d + 5.5 * 3_600_000), y = x.getUTCFullYear() - (x.getUTCMonth() < 3 ? 1 : 0); return `${String(y).slice(2)}${String(y + 1).slice(2)}`; };

const FIELDS = ["id", "display_id", "status", "created_at", "total", "credit_line_total", "credit_lines.*", "payment_status", "items.*", "items.total", "items.tax_total", "items.tax_lines.*", "shipping_methods.*", "shipping_methods.total", "shipping_methods.tax_total", "shipping_methods.tax_lines.*", "shipping_address.*", "billing_address.*", "payment_collections.payments.provider_id"];
/** Every line of an order with its GST, as it stands on the invoice. The GST report uses the same numbers. */
export function taxLines(o: any, same: boolean, hsnOf: (product_id: string) => string): Line[] {
  // Inside one state the tax is two equal halves, so it is rounded to an even number of paise.
  const line = (x: any, name: string, qty: number, hsn: string): Line => { const total = Number(x.total), full = Number(x.tax_total ?? 0), tax = same ? 2 * round(full / 2) : full; return { name, hsn, qty, total: round(total), tax: round(tax), taxable: round(total - tax), rate: (x.tax_lines ?? []).reduce((n: number, t: any) => n + Number(t.rate), 0) }; };
  // A gift card is money, not goods, and a free note is worth nothing: neither belongs on a tax invoice.
  return [...(o.items ?? []).filter((i: any) => !isGiftCard(i) && !(isGift(i) && !Number(i.total))).map((i: any) => line(i, [i.product_title, option(i)].filter(Boolean).join(", "), Number(i.quantity), hsnOf(i.product_id))), ...(o.shipping_methods ?? []).filter((m: any) => Number(m.total) > 0).map((m: any) => line(m, "Delivery", 1, "9968"))];
}
/** Paid with gift cards. Medusa also writes refunds as credits, so only ours count. */
export const giftUsed = (o: any): number => round((o.credit_lines ?? []).filter((l: any) => l?.reference === "gift-card").reduce((n: number, l: any) => n + Number(l.amount), 0));
/** Gift cards covered everything, so there is no other payment. */
export const giftPaid = (o: any) => giftUsed(o) > 0 && Number(o.total) <= 0;
/** The invoice as a PDF, or a reason why there is none. */
export async function invoiceFor(c: MedusaContainer, order_id: string): Promise<{ pdf: Buffer; number: string } | { why: string }> {
  const { result } = await getOrderDetailWorkflow(c).run({ input: { order_id, fields: FIELDS } }), o = result as any, s = extras(c);
  const [had] = await s.listInvoices({ order_id }, { take: 1 }), now = (await integration("invoice")) as Seller | null;
  if (!had) {
    if (!now) return { why: "Invoices are not set up yet." };
    if ((o.payment_collections ?? []).flatMap((p: any) => p.payments ?? []).some((p: any) => p.provider_id === "pp_system_default")) return { why: "Test orders have no invoice." };
    if (!(o.items as any[]).some((i) => !isGiftCard(i))) return { why: "Gift cards have no GST invoice. GST is charged when the card is used." };
    if (o.status === "canceled" || (o.payment_status !== "captured" && !giftPaid(o))) return { why: "The invoice is ready once the order is paid." };
    if (!CODES[o.shipping_address?.province]) return { why: "The delivery state is missing on this order." };
  }
  const inv = had ?? (await number(c, order_id, now!)), seller = inv.seller as unknown as Seller;
  const ids = [...new Set((o.items as any[]).map((i) => i.product_id).filter(Boolean))] as string[];
  const { data: products } = ids.length ? await c.resolve(ContainerRegistrationKeys.QUERY).graph({ entity: "product", fields: ["id", "hs_code"], filters: { id: ids } }) : { data: [] as any[] };
  const hs = new Map(products.map((p: any) => [p.id, p.hs_code]));
  const same = seller.gstin.slice(0, 2) === CODES[o.shipping_address?.province], lines = taxLines(o, same, (id) => hs.get(id) || seller.hsn);
  return { number: inv.number, pdf: await draw(o, seller, inv.number, new Date(inv.issued_at), lines) };
}
async function number(c: MedusaContainer, order_id: string, seller: Seller) {
  const s = extras(c), issued_at = new Date(), year = financialYear(issued_at);
  // Two orders at the same moment would want the same number. The database refuses the second, which then takes the next one.
  for (let i = 0; i < 8; i++) {
    const [last] = await s.listInvoices({ year }, { take: 1, order: { seq: "DESC" } }), seq = (last?.seq ?? 0) + 1;
    try { return await s.createInvoices({ order_id, year, seq, number: `${seller.prefix}/${year}/${String(seq).padStart(5, "0")}`, issued_at, seller: seller as never }); } catch (e) {
      if (!isDuplicate(e)) throw e;
      const [mine] = await s.listInvoices({ order_id }, { take: 1 }); if (mine) return mine;
    }
  }
  throw new Error("No invoice number could be given. Try again.");
}
function draw(o: any, seller: Seller, no: string, at: Date, lines: Line[]): Promise<Buffer> {
  return new Promise((done, fail) => {
    const d = new PDFDocument({ size: "A4", margin: 40, info: { Title: `Tax invoice ${no}`, Author: seller.legal_name } }), parts: Buffer[] = [];
    d.on("data", (x: Buffer) => parts.push(x)); d.on("end", () => done(Buffer.concat(parts))); d.on("error", fail);
    const L = 40, R = 555, NAVY = "#0B2674", GREY = "#565B66", date = (x: Date) => x.toLocaleDateString("en-IN", { day: "2-digit", month: "short", year: "numeric", timeZone: "Asia/Kolkata" });
    const a = o.shipping_address ?? {}, b = o.billing_address ?? {}, code = CODES[a.province] ?? "", same = seller.gstin.slice(0, 2) === code, gstin = b.metadata?.gstin ?? "";
    const text = (t: string, x: number, y: number, w: number, opt: PDFKit.Mixins.TextOptions & { b?: boolean; s?: number; c?: string } = {}) => { const { b: bold, s = 9, c = "#16181D", ...rest } = opt; d.font(bold ? "Helvetica-Bold" : "Helvetica").fontSize(s).fillColor(c).text(t, x, y, { width: w, ...rest }); return d.y; };
    const rule = (y: number) => d.moveTo(L, y).lineTo(R, y).lineWidth(0.6).strokeColor("#C9CBD1").stroke();
    text("Tax invoice", L, 40, 250, { b: true, s: 20, c: NAVY });
    text(`Invoice number: ${no}`, 330, 40, 225, { b: true, align: "right" }); text(`Invoice date: ${date(at)}`, 330, 54, 225, { align: "right" }); text(`Order: ${o.display_id}, ${date(new Date(o.created_at))}`, 330, 68, 225, { align: "right" });
    let y = 98; rule(y); y += 12;
    const box = (h: string, l: string[], x: number) => { let n = text(h, x, y, 160, { c: GREY, s: 8 }) + 2; l.filter(Boolean).forEach((t, i) => { n = text(t, x, n, 160, { b: !i }); }); return n; };
    const addr = addressLines(a), place = `Place of supply: ${a.province ?? ""} (${code})`;
    y = Math.max(box("Sold by", [seller.legal_name, seller.address, `GSTIN: ${seller.gstin}`], L), box("Billed to", [...(gstin ? [b.company || addr[0], ...addr.slice(1), `GSTIN: ${gstin}`] : addr)], 215), box("Delivered to", [...addr, place], 390)) + 14;
    const cols = [[L, 18], [60, 168], [232, 44], [278, 26], [306, 66], [374, 30], [406, 72], [480, 75]] as const, heads = ["#", "Item", "HSN/SAC", "Qty", "Taxable", "GST %", same ? "CGST + SGST" : "IGST", "Total (Rs.)"];
    const head = () => { d.rect(L, y, R - L, 20).fill("#EDEEF0"); heads.forEach((h, i) => text(h, cols[i][0] + (i ? 0 : 4), y + 6, cols[i][1], { b: true, s: 8, align: i > 2 ? "right" : "left" })); y += 26; };
    head();
    lines.forEach((l, i) => {
      const h = d.font("Helvetica").fontSize(9).heightOfString(l.name, { width: cols[1][1] });
      if (y + h > 740) { d.addPage(); y = 40; head(); }
      const cells = [String(i + 1), l.name, l.hsn, String(l.qty), money(l.taxable), String(l.rate), same ? `${money(l.tax / 2)} + ${money(l.tax / 2)}` : money(l.tax), money(l.total)];
      cells.forEach((t, j) => text(t, cols[j][0] + (j ? 0 : 4), y, cols[j][1], { align: j > 2 ? "right" : "left", s: j === 6 && same ? 8 : 9 }));
      y += h + 7; rule(y - 3);
    });
    if (y > 620) { d.addPage(); y = 40; }
    const sum = (f: (l: Line) => number) => round(lines.reduce((n, l) => n + f(l), 0)), tax = sum((l) => l.tax), half = round(tax / 2), total = sum((l) => l.total); y += 8;
    const row = (t: string, v: number, bold = false) => { text(t, 330, y, 135, { b: bold }); text(money(v), 465, y, 90, { align: "right", b: bold }); y += 16; };
    row("Taxable value", sum((l) => l.taxable)); if (same) { row("CGST", half); row("SGST", half); } else row("IGST", tax);
    const card = giftUsed(o), due = round(Number(o.total) + card - (o.items as any[]).filter(isGiftCard).reduce((n, i) => n + Number(i.total), 0));
    const off = round(due - total); if (off) row("Rounding", off); row("Invoice total (Rs.)", due, true); if (card) row("Paid by gift card", card);
    y += 10; text("Prices include GST after any discount. Reverse charge: No.", L, y, R - L, { c: GREY, s: 8 }); text(`For ${seller.legal_name}. This is a computer-generated invoice and needs no signature.`, L, y + 12, R - L, { c: GREY, s: 8 });
    d.end();
  });
}
