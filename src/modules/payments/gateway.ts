import type { payments, refunds } from "@/db/schema";

/** The payment company answered, and the answer was no. `message` is its own. */
export class GatewayRefused extends Error { constructor(message: string, readonly status: number) { super(message); } }
/** No clear answer. The request may or may not have gone through, so check before trying again. */
export class GatewaySilent extends Error {}
export const isGatewayError = (error: unknown): error is GatewayRefused | GatewaySilent => error instanceof GatewayRefused || error instanceof GatewaySilent;

export type Provider = Exclude<typeof payments.$inferSelect["provider"], "transfer" | "cash" | "card">;
export type RefundState = typeof refunds.$inferSelect["status"];
export interface Said { id: string; paid: boolean; reference: string; amountMinor: number; currency: string; channel: string | null; feeMinor: number | null }
export interface Bank { name: string; code: string }

/**
 * What èki needs from a company that takes payments. Everything above this line of code works with these and never
 * with one company's own words, so another one is a new file here, a line in gateways.ts, its own message address
 * and its name in the database's list.
 */
export interface Gateway {
  label: string;
  /** Opens a page to pay on, and gives its address. The money goes to the shop's own account there. */
  start(o: { email: string; amountMinor: number; currency: string; reference: string; callbackUrl: string; shopAccount: string; orderNumber: number }): Promise<string>;
  /** What happened to a payment, from the company itself. */
  look(reference: string): Promise<Said>;
  refund(payment: string, amountMinor: number, reference: string, note: string): Promise<RefundState>;
  /** Null when the company has never heard of this refund. */
  lookRefund(reference: string): Promise<RefundState | null>;
  banks(currency: string): Promise<Bank[]>;
  accountName(number: string, bank: string): Promise<string>;
  /** Links a shop's bank account, or changes it, and gives the company's code for it. */
  connect(code: string | null, o: { name: string; bank: string; number: string }): Promise<string>;
  /** Asks for something harmless that needs a working key. */
  check(): Promise<void>;
}
