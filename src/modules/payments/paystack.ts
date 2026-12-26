import { createHmac, timingSafeEqual } from "node:crypto";
import { env } from "@/lib/env";

/** Paystack answered, and the answer was no. `message` is Paystack's own. */
export class PaystackRefused extends Error { constructor(message: string, readonly status: number) { super(message); } }
/** No clear answer. The request may or may not have gone through, so check before trying again. */
export class PaystackSilent extends Error {}

async function call<T>(method: "GET" | "POST" | "PUT", path: string, body?: unknown): Promise<T> {
  const key = env.paystackKey;
  if (!key) throw new PaystackRefused("Online payment is not switched on.", 0);
  let response: Response;
  try {
    response = await fetch(`https://api.paystack.co${path}`, {
      method, headers: { Authorization: `Bearer ${key}`, ...(body ? { "Content-Type": "application/json" } : {}) },
      body: body ? JSON.stringify(body) : undefined, signal: AbortSignal.timeout(15_000), cache: "no-store",
    });
  } catch (error) {
    throw new PaystackSilent(`Paystack did not answer: ${(error as Error).message}`);
  }
  const answer = (await response.json().catch(() => null)) as { status?: boolean; message?: string; data?: T } | null;
  if (response.status >= 500 || response.status === 429 || !answer) throw new PaystackSilent(`Paystack answered ${response.status}`);
  if (!response.ok || !answer.status) throw new PaystackRefused(answer.message ?? "Paystack refused the request", response.status);
  return answer.data as T;
}

export const initialize = (o: { email: string; amountMinor: number; currency: string; reference: string; callbackUrl: string; subaccount: string; orderNumber: number }) =>
  call<{ authorization_url: string }>("POST", "/transaction/initialize", {
    email: o.email, amount: String(o.amountMinor), currency: o.currency, reference: o.reference, callback_url: o.callbackUrl,
    // The shop is paid directly and pays Paystack's fee. èki takes nothing.
    subaccount: o.subaccount, bearer: "subaccount", transaction_charge: 0,
    metadata: JSON.stringify({ custom_fields: [{ display_name: "Order", variable_name: "order", value: String(o.orderNumber) }] }),
  }).then((d) => {
    const url = new URL(d.authorization_url);
    if (url.protocol !== "https:" || !url.hostname.endsWith(".paystack.com")) throw new PaystackRefused("Paystack gave an address we do not know", 0);
    return url.toString();
  });

export interface Transaction { id: number | string; status: string; reference: string; amount: number; currency: string; channel: string | null; fees: number | null; paid_at: string | null; subaccount?: { subaccount_code?: string } | null }
export const verify = (reference: string) => call<Transaction>("GET", `/transaction/verify/${encodeURIComponent(reference)}`);

export interface Refund { id: number; status: string; amount: number; reference?: string }
export const refund = (transaction: string, amountMinor: number, reference: string, note: string) =>
  call<Refund>("POST", "/refund", { transaction, amount: amountMinor, reference, merchant_note: note });
export const findRefund = (reference: string) => call<Refund[]>("GET", `/refund?reference=${encodeURIComponent(reference)}`).then((all) => all[0] ?? null);

export interface Bank { name: string; code: string }
let banks: { at: number; currency: string; list: Bank[] } | undefined;
export async function listBanks(currency: string): Promise<Bank[]> {
  if (banks?.currency === currency && Date.now() - banks.at < 24 * 60 * 60_000) return banks.list;
  const all = await call<(Bank & { active: boolean })[]>("GET", `/bank?currency=${encodeURIComponent(currency)}&perPage=100`);
  const seen = new Set<string>();
  const list = all.filter((b) => b.active && !seen.has(b.code) && seen.add(b.code)).map(({ name, code }) => ({ name, code })).sort((a, b) => a.name.localeCompare(b.name));
  banks = { at: Date.now(), currency, list };
  return list;
}
export const resolveAccount = (number: string, bank: string) =>
  call<{ account_name: string }>("GET", `/bank/resolve?account_number=${encodeURIComponent(number)}&bank_code=${encodeURIComponent(bank)}`).then((d) => d.account_name);
export const saveSubaccount = (code: string | null, o: { name: string; bank: string; number: string }) =>
  call<{ subaccount_code: string }>(code ? "PUT" : "POST", code ? `/subaccount/${encodeURIComponent(code)}` : "/subaccount", {
    business_name: o.name, settlement_bank: o.bank, bank_code: o.bank, account_number: o.number, percentage_charge: 0,
  }).then((d) => d.subaccount_code);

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
