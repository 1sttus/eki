import { createHmac, timingSafeEqual } from "node:crypto";
import { env } from "@/lib/env";
import { GatewayRefused, GatewaySilent, type Bank, type Gateway, type RefundState } from "./gateway";

async function call<T>(method: "GET" | "POST" | "PUT", path: string, body?: unknown): Promise<T> {
  const key = env.paystackKey;
  if (!key) throw new GatewayRefused("Online payment is not switched on.", 0);
  let response: Response;
  try {
    response = await fetch(`https://api.paystack.co${path}`, {
      method, headers: { Authorization: `Bearer ${key}`, ...(body ? { "Content-Type": "application/json" } : {}) },
      body: body ? JSON.stringify(body) : undefined, signal: AbortSignal.timeout(15_000), cache: "no-store",
    });
  } catch (error) {
    throw new GatewaySilent(`Paystack did not answer: ${(error as Error).message}`);
  }
  const answer = (await response.json().catch(() => null)) as { status?: boolean; message?: string; data?: T } | null;
  if (response.status >= 500 || response.status === 429 || !answer) throw new GatewaySilent(`Paystack answered ${response.status}`);
  if (!response.ok || !answer.status) throw new GatewayRefused(answer.message ?? "Paystack refused the request", response.status);
  return answer.data as T;
}

interface Transaction { id: number | string; status: string; reference: string; amount: number; currency: string; channel: string | null; fees: number | null }
interface Refund { status: string }
const refundState = ({ status }: Refund): RefundState => (status === "processed" ? "done" : status === "failed" ? "failed" : status === "needs-attention" ? "attention" : "pending");

let banks: { at: number; currency: string; list: Bank[] } | undefined;
export const paystack: Gateway = {
  label: "Paystack",
  async start(o) {
    const { authorization_url } = await call<{ authorization_url: string }>("POST", "/transaction/initialize", {
      email: o.email, amount: String(o.amountMinor), currency: o.currency, reference: o.reference, callback_url: o.callbackUrl,
      // The shop is paid directly and pays Paystack's fee. èki takes nothing.
      subaccount: o.shopAccount, bearer: "subaccount", transaction_charge: 0,
      metadata: JSON.stringify({ custom_fields: [{ display_name: "Order", variable_name: "order", value: String(o.orderNumber) }] }),
    });
    const url = new URL(authorization_url);
    if (url.protocol !== "https:" || !url.hostname.endsWith(".paystack.com")) throw new GatewayRefused("Paystack gave an address we do not know", 0);
    return url.toString();
  },
  async look(reference) {
    const t = await call<Transaction>("GET", `/transaction/verify/${encodeURIComponent(reference)}`);
    return { id: String(t.id), paid: t.status === "success", reference: t.reference, amountMinor: Number(t.amount), currency: t.currency, channel: t.channel, feeMinor: t.fees };
  },
  refund: (payment, amountMinor, reference, note) => call<Refund>("POST", "/refund", { transaction: payment, amount: amountMinor, reference, merchant_note: note }).then(refundState),
  lookRefund: (reference) => call<Refund[]>("GET", `/refund?reference=${encodeURIComponent(reference)}`).then(([made]) => (made ? refundState(made) : null)),
  async banks(currency) {
    if (banks?.currency === currency && Date.now() - banks.at < 24 * 60 * 60_000) return banks.list;
    const all = await call<(Bank & { active: boolean })[]>("GET", `/bank?currency=${encodeURIComponent(currency)}&perPage=100`);
    const seen = new Set<string>();
    const list = all.filter((b) => b.active && !seen.has(b.code) && seen.add(b.code)).map(({ name, code }) => ({ name, code })).sort((a, b) => a.name.localeCompare(b.name));
    banks = { at: Date.now(), currency, list };
    return list;
  },
  accountName: (number, bank) => call<{ account_name: string }>("GET", `/bank/resolve?account_number=${encodeURIComponent(number)}&bank_code=${encodeURIComponent(bank)}`).then((d) => d.account_name),
  connect: (code, o) => call<{ subaccount_code: string }>(code ? "PUT" : "POST", code ? `/subaccount/${encodeURIComponent(code)}` : "/subaccount", {
    business_name: o.name, settlement_bank: o.bank, bank_code: o.bank, account_number: o.number, percentage_charge: 0,
  }).then((d) => d.subaccount_code),
  async check() { await call("GET", "/transaction?perPage=1"); },
};

const same = (secret: string, parts: (string | Buffer)[], hex: string) => {
  if (!/^[0-9a-f]{128}$/.test(hex)) return false;
  const mac = createHmac("sha512", secret);
  for (const part of parts) mac.update(part);
  return timingSafeEqual(mac.digest(), Buffer.from(hex, "hex"));
};

/** Whether a message really came from Paystack. `body` must be the exact bytes received. */
export function isGenuine(body: Buffer, headers: Headers, now = Date.now()) {
  const signed = headers.get("paystack-signature");
  if (signed && env.paystackWebhookSecret) {
    const parts = signed.split(",").map((p) => [p.slice(0, p.indexOf("=")).trim(), p.slice(p.indexOf("=") + 1).trim()] as const);
    const times = parts.filter(([k]) => k === "t").map(([, v]) => v);
    if (times.length !== 1 || !/^\d+$/.test(times[0]!) || Math.abs(now / 1000 - Number(times[0])) > 300) return false;
    return parts.some(([k, v]) => k === "v1" && same(env.paystackWebhookSecret!, [`${times[0]}.`, body], v.slice(v.indexOf(":") + 1)));
  }
  // The older header, sent while the account has a secret key and no signing secret of its own.
  const older = headers.get("x-paystack-signature");
  return Boolean(older && env.paystackKey && !env.paystackWebhookSecret && same(env.paystackKey, [body], older));
}
