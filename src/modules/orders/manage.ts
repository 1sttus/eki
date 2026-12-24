import { and, count, desc, eq, ilike, inArray, or, sql, type SQL } from "drizzle-orm";
import { asStore, type Tx } from "@/db/client";
import { orderEvents, orderLines, orders, payments, refunds, stockMoves } from "@/db/schema";
import { receiveMoney, totalRefunds } from "@/modules/payments/service";
import { can, type Role } from "@/modules/stores/permissions";
import { record, StoreProblem } from "@/modules/stores/service";
import { release } from "./checkout";
import { isOpen, needsManager, nextStep, statusName } from "./workflow";

export const ORDERS_ON_A_PAGE = 30;
export const filters = {
  open: "To do", waiting: "Waiting for payment", completed: "Completed", stopped: "Cancelled", all: "All",
} as const;
export type Filter = keyof typeof filters;
const inFilter: Record<Filter, SQL | undefined> = {
  open: inArray(orders.status, ["new", "accepted", "preparing", "ready", "sent"]),
  waiting: eq(orders.status, "waiting"),
  completed: eq(orders.status, "completed"),
  stopped: inArray(orders.status, ["cancelled", "expired"]),
  all: undefined,
};

/** Searching by phone or name is left out for roles that may not see customers. */
export async function listOrders(tx: Tx, filter: Filter, q: string, page: number, contacts: boolean) {
  const digits = q.replace(/\D/g, "");
  const like = `%${q.replace(/[\\%_]/g, "\\$&")}%`;
  const found = q
    ? or(/^\d{1,9}$/.test(q) ? eq(orders.number, Number(q)) : undefined, ...(contacts ? [ilike(orders.name, like), ilike(orders.email, like), digits.length >= 4 ? sql`regexp_replace(${orders.phone}, '\\D', '', 'g') like ${`%${digits.replace(/^0/, "")}%`}` : undefined] : [])) ?? sql`false`
    : undefined;
  const where = and(inFilter[filter], found);
  const rows = await tx.select().from(orders).where(where).orderBy(desc(orders.placedAt), desc(orders.number)).limit(ORDERS_ON_A_PAGE).offset((page - 1) * ORDERS_ON_A_PAGE);
  const [total] = await tx.select({ n: count() }).from(orders).where(where);
  return { rows, total: total!.n };
}
export const countOpen = (tx: Tx) => tx.select({ n: count() }).from(orders).where(inFilter.open).then((r) => r[0]!.n);

const isId = (id: string) => /^[0-9a-f-]{36}$/i.test(id);
export async function readOrder(tx: Tx, id: string) {
  if (!isId(id)) return null;
  const [order] = await tx.select().from(orders).where(eq(orders.id, id));
  if (!order) return null;
  const mine = eq(orderLines.orderId, id);
  return {
    order,
    lines: await tx.select().from(orderLines).where(mine),
    events: await tx.select().from(orderEvents).where(eq(orderEvents.orderId, id)).orderBy(orderEvents.id),
    payments: await tx.select().from(payments).where(eq(payments.orderId, id)).orderBy(payments.createdAt),
    refunds: await tx.select().from(refunds).where(eq(refunds.orderId, id)).orderBy(refunds.createdAt),
    restocked: (await tx.select({ n: count() }).from(stockMoves).where(and(eq(stockMoves.orderId, id), eq(stockMoves.why, "returned"))))[0]!.n > 0,
  };
}

interface Actor { storeId: string; personId: string; role: Role }
const lock = async (tx: Tx, id: string) => {
  const [order] = isId(id) ? await tx.select().from(orders).where(eq(orders.id, id)).for("update") : [];
  if (!order) throw new StoreProblem("That order could not be found.");
  return order;
};

/** Takes an order one step on. `from` is what the person saw, so two people pressing at once move it once. */
export const moveOrder = (who: Actor, id: string, from: string) =>
  asStore(who.storeId, async (tx) => {
    const order = await lock(tx, id);
    const to = nextStep(order);
    if (order.status !== from || !to) throw new StoreProblem(`Someone else has changed this order. It is now: ${statusName(order).toLowerCase()}.`);
    if (to === "completed" && order.payment !== "paid") {
      if (order.method !== "delivery") throw new StoreProblem("Confirm the payment first.");
      await takeMoney(tx, who, order, "cash");
    }
    await tx.update(orders).set({ status: to, holdUntil: null, ...(to === "completed" ? { closedAt: sql`now()` as never, holding: false } : {}) }).where(eq(orders.id, id));
    await tx.insert(orderEvents).values({ storeId: who.storeId, orderId: id, what: to, actorId: who.personId });
    await record(tx, who.storeId, who.personId, "order.moved", { order: order.number, to: statusName({ status: to, pickup: order.pickup }) });
    return { key: order.key, to };
  });

async function takeMoney(tx: Tx, who: Actor, order: typeof orders.$inferSelect, provider: "transfer" | "cash") {
  await tx.insert(payments).values({
    id: crypto.randomUUID(), storeId: who.storeId, orderId: order.id, provider, reference: `${provider}-${crypto.randomUUID()}`,
    amountMinor: order.totalMinor, currency: order.currency, status: "paid", confirmedBy: who.personId, paidAt: sql`now()` as never,
  });
  return receiveMoney(tx, order, who.personId);
}

/** The shop has seen the money in its own bank or hand. */
export const confirmMoney = (who: Actor, id: string) =>
  asStore(who.storeId, async (tx) => {
    const order = await lock(tx, id);
    if (order.payment === "paid") throw new StoreProblem("This order is already marked as paid.");
    if (order.method === "paystack") throw new StoreProblem("Paystack confirms this payment, not the shop.");
    if (order.status === "cancelled") throw new StoreProblem("This order is cancelled.");
    const { stopped } = await takeMoney(tx, who, order, order.method === "transfer" ? "transfer" : "cash");
    await record(tx, who.storeId, who.personId, "order.paid", { order: order.number });
    return { key: order.key, stopped };
  });

/** The customer says they paid, but nothing has come in. */
export const notReceived = (who: Actor, id: string) =>
  asStore(who.storeId, async (tx) => {
    const order = await lock(tx, id);
    if (order.payment !== "claimed") throw new StoreProblem("This order has changed. Refresh the page.");
    await tx.update(orders).set({ payment: "unpaid", ...(order.status === "new" ? { holdUntil: sql`now() + interval '24 hours'` as never } : {}) }).where(eq(orders.id, id));
    await tx.insert(orderEvents).values({ storeId: who.storeId, orderId: id, what: "unclaimed", actorId: who.personId });
  });

/** Stops an order. A paid order, or one being worked on, needs a manager. */
export const stopOrder = (who: Actor, id: string, reason: string, restock: boolean) =>
  asStore(who.storeId, async (tx) => {
    const order = await lock(tx, id);
    if (order.status !== "waiting" && !isOpen(order.status)) throw new StoreProblem("This order is already closed.");
    if (order.status === "waiting") throw new StoreProblem("The customer may be paying right now. If they do not, it closes by itself in 15 minutes.");
    if (needsManager(order) && !can(who.role, "refunds.make")) throw new StoreProblem("Ask an owner or administrator to cancel this one.");
    await release(tx, order, "cancelled", reason, { restock, actorId: who.personId });
    await record(tx, who.storeId, who.personId, "order.cancelled", { order: order.number, reason });
    return { key: order.key, paid: order.payment === "paid" };
  });

/** Writes a refund down. Paystack ones are sent afterwards; the others record money the shop has sent itself. */
export const writeRefund = (who: Actor, id: string, amountMinor: number, reason: string) =>
  asStore(who.storeId, async (tx) => {
    if (!can(who.role, "refunds.make")) throw new StoreProblem("Ask an owner or administrator to make refunds.");
    const order = await lock(tx, id);
    const [payment] = await tx.select().from(payments).where(and(eq(payments.orderId, id), eq(payments.status, "paid"))).orderBy(payments.createdAt).limit(1);
    if (!payment || order.payment !== "paid") throw new StoreProblem("There is no payment to refund.");
    if (amountMinor <= 0 || amountMinor > order.totalMinor - order.refundedMinor) throw new StoreProblem("That is more than is left to refund.");
    const online = payment.provider === "paystack";
    const refundId = crypto.randomUUID();
    await tx.insert(refunds).values({
      id: refundId, storeId: who.storeId, orderId: id, paymentId: payment.id, provider: online ? "paystack" : "manual",
      reference: `refund-${refundId}`, amountMinor, reason, actorId: who.personId, status: online ? "pending" : "done",
    });
    await totalRefunds(tx, id);
    await tx.insert(orderEvents).values({ storeId: who.storeId, orderId: id, what: "refunded", actorId: who.personId, note: reason });
    await record(tx, who.storeId, who.personId, "order.refunded", { order: order.number });
    return { key: order.key, refundId: online ? refundId : null };
  });

