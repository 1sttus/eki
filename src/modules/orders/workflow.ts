import { isJob, isTimed, type DoneAt, type Style } from "./ways";

export type Status = "waiting" | "new" | "accepted" | "preparing" | "ready" | "sent" | "completed" | "cancelled" | "expired";
/** Cash and card are for sales the shop makes in person. */
export type Method = "paystack" | "transfer" | "delivery" | "cash" | "card";
interface Order { status: Status; pickup: boolean; doneAt?: DoneAt | null; style?: Style | null; lineAt?: Date | null; payment: string; method: Method; totalMinor: number; refundedMinor: number }

/** The one step an order can take next. Anything else is refused, whatever a browser sends. */
export function nextStep(o: Pick<Order, "status" | "pickup" | "doneAt" | "style">): Status | null {
  // Someone is served, then done. Someone photographed is done once the pictures are delivered.
  if (isTimed(o.style) && (o.status === "new" || o.status === "accepted")) return o.status === "new" ? "accepted" : "preparing";
  if (o.style === "visit") return o.status === "preparing" ? "completed" : null;
  // Work is delivered with its files, so that is not a step to tap. The customer accepts it.
  if (isJob(o.style)) return o.status === "new" ? "accepted" : o.status === "sent" ? "completed" : null;
  // A booking is agreed, then done. There is nothing to pack or send.
  if (o.doneAt) return o.status === "new" ? "accepted" : o.status === "accepted" ? "completed" : null;
  switch (o.status) {
    case "new": return "accepted";
    case "accepted": return "preparing";
    case "preparing": return "ready";
    case "ready": return o.pickup ? "completed" : "sent";
    case "sent": return "completed";
    default: return null;
  }
}
export const isOpen = (status: Status) => ["new", "accepted", "preparing", "ready", "sent"].includes(status);
/** Once work has started, or money has come in, stopping an order is a manager's decision. */
export const needsManager = (o: Pick<Order, "status" | "payment">) => o.payment === "paid" || ["preparing", "ready", "sent"].includes(o.status);
/** Where work can be delivered from: a job in progress, or pictures being edited. */
export const canDeliver = (o: Pick<Order, "status" | "style">) => (o.style === "project" && o.status === "accepted") || (o.style === "shoot" && o.status === "preparing");
/** How long a customer has to answer delivered work before the shop may close the order. */
export const ANSWER_DAYS = 3;
/** Goods leave the shop only once they are paid for, unless the customer pays at the door. */
export const needsMoney = (to: Status, o: Pick<Order, "payment" | "method">) => (to === "sent" || to === "completed") && o.payment !== "paid" && o.method !== "delivery" && o.method !== "cash";
/** Money was received for an order that is not going ahead. */
export const owesRefund = (o: Order) => o.payment === "paid" && (o.status === "cancelled" || o.status === "expired") && o.refundedMinor < o.totalMinor;

export const statusName = (o: Pick<Order, "status" | "pickup" | "doneAt" | "style" | "lineAt"> & { declined?: boolean }) =>
  o.declined ? "Turned down" : ({
    waiting: "Waiting for payment", new: "New", accepted: o.style === "project" ? "In progress" : o.lineAt ? "In line" : o.doneAt ? "Booked" : "Accepted", preparing: o.style === "visit" ? "Being served" : o.style === "shoot" ? "Being edited" : "Being prepared", ready: o.pickup ? "Ready to collect" : "Ready to go",
    sent: isJob(o.style) ? "Delivered" : "On its way", completed: "Completed", cancelled: "Cancelled", expired: "Not paid in time",
  })[o.status];
export const stepName = (to: Status, o: Pick<Order, "pickup" | "method" | "payment" | "doneAt" | "style">) =>
  ({
    accepted: o.style === "project" ? "Accept and start" : o.doneAt ? "Accept booking" : "Accept order", preparing: o.style === "visit" ? "Start now" : o.style === "shoot" ? "The session is done" : "Start preparing", ready: "Mark as ready", sent: "Send it out",
    completed: o.doneAt ? ((o.method === "delivery" || o.method === "cash") && o.payment !== "paid" ? "Done and paid" : "Mark as done") : o.method === "delivery" && o.payment !== "paid" ? (o.pickup ? "Collected and paid" : "Delivered and paid") : o.pickup ? "Mark as collected" : "Mark as delivered",
  })[to as string] ?? "";
export const paymentName = (o: Order) =>
  o.refundedMinor >= o.totalMinor && o.totalMinor > 0 && o.payment === "paid" ? "Refunded"
  : o.refundedMinor > 0 ? "Partly refunded"
  : o.payment === "paid" ? "Paid"
  : o.payment === "claimed" ? "Customer says it is paid"
  : o.method === "cash" ? "Pays when it is done"
  : o.method === "delivery" ? (o.doneAt ? "Pays when it is done" : o.pickup ? "Pays on collection" : "Pays on delivery") : "Not paid";
export const methodFor = (o: Pick<Order, "method" | "doneAt">) => (o.doneAt && o.method === "delivery" ? "Pay when it is done" : methodName[o.method]);
export const methodName: Record<Method, string> = { paystack: "Card, bank or USSD", transfer: "Bank transfer", delivery: "Pay on delivery", cash: "Cash", card: "Card machine" };
export const counterMethods = ["cash", "transfer", "card"] as const satisfies Method[];
