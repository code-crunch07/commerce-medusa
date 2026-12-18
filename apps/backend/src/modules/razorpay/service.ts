import { createHmac, timingSafeEqual } from "crypto";
import { AbstractPaymentProvider, BigNumber, MedusaError, PaymentActions, PaymentSessionStatus } from "@medusajs/framework/utils";
import { base, integration, valuesOf } from "../../lib/integrations";
import type {
  AuthorizePaymentInput, AuthorizePaymentOutput, BigNumberInput, CancelPaymentInput, CancelPaymentOutput, CapturePaymentInput, CapturePaymentOutput,
  DeletePaymentInput, DeletePaymentOutput, GetPaymentStatusInput, GetPaymentStatusOutput, InitiatePaymentInput, InitiatePaymentOutput, Logger,
  ProviderWebhookPayload, RefundPaymentInput, RefundPaymentOutput, RetrievePaymentInput, RetrievePaymentOutput, UpdatePaymentInput, UpdatePaymentOutput, WebhookActionResult,
} from "@medusajs/framework/types";

type Options = Record<string, unknown>;
type RzOrder = { id: string; amount: number; currency: string; status: string; notes?: Record<string, string> };
type RzPayment = { id: string; order_id: string; amount: number; currency: string; status: "created" | "authorized" | "captured" | "refunded" | "failed"; method?: string };

/** Razorpay counts in paise, Medusa in rupees. */
const toPaise = (v: BigNumberInput) => Math.round(new BigNumber(v).numeric * 100);

export default class RazorpayProvider extends AbstractPaymentProvider<Options> {
  static identifier = "razorpay";
  protected logger_: Logger;

  constructor(container: { logger: Logger }, options: Options) {
    super(container, options);
    this.logger_ = container.logger;
  }

  /** Keys come from Integrations in the admin. Refunds and checks still work after the service is switched off there. */
  private async keys() {
    const { values: v } = await valuesOf("razorpay");
    if (!v.key_id || !v.key_secret) throw new MedusaError(MedusaError.Types.NOT_ALLOWED, "Razorpay is not connected.");
    return v;
  }
  private async api<T>(path: string, body?: unknown, headers: Record<string, string> = {}): Promise<T> {
    const v = await this.keys();
    const r = await fetch(`${base("RAZORPAY_API_URL", "https://api.razorpay.com")}/v1${path}`, {
      method: body ? "POST" : "GET",
      headers: { authorization: "Basic " + Buffer.from(`${v.key_id}:${v.key_secret}`).toString("base64"), "content-type": "application/json", ...headers },
      body: body ? JSON.stringify(body) : undefined,
      signal: AbortSignal.timeout(20_000),
    });
    const j = await r.json().catch(() => ({}));
    if (!r.ok) throw new MedusaError(MedusaError.Types.UNEXPECTED_STATE, `Razorpay: ${j?.error?.description ?? `request failed (${r.status})`}`);
    return j as T;
  }

  /** The successful payment for an order, asked from Razorpay itself: nothing sent by the browser is trusted. */
  private async paid(data?: Record<string, unknown>): Promise<RzPayment | undefined> {
    const id = data?.id as string | undefined;
    if (!id) return;
    const { items } = await this.api<{ items: RzPayment[] }>(`/orders/${id}/payments`);
    const good = items.filter((p) => p.amount === data!.amount && p.currency === data!.currency);
    return good.find((p) => p.status === "captured") ?? good.find((p) => p.status === "authorized") ?? good.find((p) => p.status === "refunded");
  }
  private async capture(p: RzPayment): Promise<RzPayment> {
    if (p.status !== "authorized") return p;
    try {
      return await this.api<RzPayment>(`/payments/${p.id}/capture`, { amount: p.amount, currency: p.currency });
    } catch (e) {
      // Razorpay may have captured it by itself a moment earlier.
      const now = await this.api<RzPayment>(`/payments/${p.id}`);
      if (now.status === "captured") return now;
      throw e;
    }
  }

  async initiatePayment({ amount, currency_code, data }: InitiatePaymentInput): Promise<InitiatePaymentOutput> {
    if (!(await integration("razorpay"))) throw new MedusaError(MedusaError.Types.NOT_ALLOWED, "Online payment is off.");
    const session_id = String(data?.session_id ?? ""), { key_id } = await this.keys();
    const order = await this.api<RzOrder>("/orders", {
      amount: toPaise(amount), currency: currency_code.toUpperCase(), receipt: session_id.slice(0, 40), payment_capture: 1, notes: { session_id },
    });
    return { id: order.id, status: PaymentSessionStatus.PENDING, data: { id: order.id, amount: order.amount, currency: order.currency, key: key_id, session_id } };
  }
  async updatePayment(input: UpdatePaymentInput): Promise<UpdatePaymentOutput> {
    if (input.data?.id && input.data.amount === toPaise(input.amount)) return { data: input.data };
    // A Razorpay order cannot change its amount, so a new one is needed.
    const { data, status } = await this.initiatePayment(input as unknown as InitiatePaymentInput);
    return { data, status };
  }
  async authorizePayment({ data }: AuthorizePaymentInput): Promise<AuthorizePaymentOutput> {
    const found = await this.paid(data);
    if (!found || found.status === "refunded") return { status: PaymentSessionStatus.PENDING, data };
    const p = await this.capture(found);
    return { status: PaymentSessionStatus.CAPTURED, data: { ...data, payment_id: p.id, method: p.method } };
  }
  async capturePayment({ data }: CapturePaymentInput): Promise<CapturePaymentOutput> {
    const p = await this.api<RzPayment>(`/payments/${data?.payment_id}`);
    await this.capture(p);
    return { data };
  }
  async refundPayment({ data, amount, context }: RefundPaymentInput): Promise<RefundPaymentOutput> {
    const key = context?.idempotency_key;
    const r = await this.api<{ id: string }>(`/payments/${data?.payment_id}/refund`, { amount: toPaise(amount) }, key ? { "X-Refund-Idempotency": key } : {});
    return { data: { ...data, refund_id: r.id } };
  }
  /** Razorpay has no cancel call: unpaid orders simply expire. Anything already captured goes back to the customer. */
  async cancelPayment({ data }: CancelPaymentInput): Promise<CancelPaymentOutput> {
    if (data?.payment_id) {
      const p = await this.api<RzPayment & { amount_refunded: number }>(`/payments/${data.payment_id}`);
      if (p.status === "captured" && p.amount > (p.amount_refunded ?? 0)) await this.api(`/payments/${p.id}/refund`, { amount: p.amount - (p.amount_refunded ?? 0) });
    }
    return { data };
  }
  async deletePayment({ data }: DeletePaymentInput): Promise<DeletePaymentOutput> { return { data }; }
  async retrievePayment({ data }: RetrievePaymentInput): Promise<RetrievePaymentOutput> { return { data: { ...data, ...(await this.api<RzOrder>(`/orders/${data?.id}`)) } }; }
  async getPaymentStatus({ data }: GetPaymentStatusInput): Promise<GetPaymentStatusOutput> {
    const p = await this.paid(data);
    return { data, status: p?.status === "captured" ? PaymentSessionStatus.CAPTURED : p?.status === "authorized" ? PaymentSessionStatus.AUTHORIZED : PaymentSessionStatus.PENDING };
  }

  /** Completes the order even when the customer closes the browser right after paying. */
  async getWebhookActionAndData({ rawData, headers }: ProviderWebhookPayload["payload"]): Promise<WebhookActionResult> {
    const none: WebhookActionResult = { action: PaymentActions.NOT_SUPPORTED };
    const webhookSecret = (await valuesOf("razorpay")).values.webhook_secret;
    if (!webhookSecret) { this.logger_.error("Razorpay webhook ignored: the webhook secret is not set under Integrations."); return none; }
    const mine = createHmac("sha256", webhookSecret).update(rawData as Buffer | string).digest(), theirs = Buffer.from(String(headers["x-razorpay-signature"] ?? ""), "hex");
    if (mine.length !== theirs.length || !timingSafeEqual(mine, theirs)) { this.logger_.warn("Razorpay webhook ignored: wrong signature."); return none; }
    const { event, payload } = JSON.parse(rawData.toString()) as { event: string; payload: { order?: { entity: RzOrder }; payment?: { entity: RzPayment } } };
    const payment = payload.payment?.entity;
    if ((event !== "order.paid" && event !== "payment.captured") || !payment?.order_id) return none;
    const order = payload.order?.entity ?? (await this.api<RzOrder>(`/orders/${payment.order_id}`));
    const session_id = order.notes?.session_id;
    return session_id ? { action: PaymentActions.SUCCESSFUL, data: { session_id, amount: new BigNumber(payment.amount / 100) } } : none;
  }
}
