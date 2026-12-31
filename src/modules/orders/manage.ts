import { isBooked } from "@/modules/delivery/people";
import { randomBytes } from "node:crypto";
import { and, count, desc, eq, getTableColumns, ilike, inArray, or, sql, type SQL } from "drizzle-orm";
import { asStore, type Tx } from "@/db/client";
import { orderEvents, orderLines, orders, payments, refundRequests, refunds } from "@/db/schema";
import { gatewayFor } from "@/modules/payments/gateways";
import { receiveMoney, totalRefunds } from "@/modules/payments/service";
import { can, type Role } from "@/modules/stores/permissions";
import { readStore, record, StoreProblem } from "@/modules/stores/service";
import { CheckoutProblem, isTaken, moveTime as moveIt, priceOrder, release, TAKEN, type Wanted } from "./checkout";
import { lineEnds } from "./diary";
import { readDiary } from "./schedule";
import { goodsOut, OutOfStock, returnStock, takeStock } from "./stock";
import { dayIn, isJob, styleOf } from "./ways";
import { ANSWER_DAYS, isOpen, needsManager, needsMoney, nextStep, statusName, type counterMethods } from "./workflow";

export const ORDERS_ON_A_PAGE = 30;
export const filters = {
  open: "To do", waiting: "Waiting for payment", completed: "Completed", stopped: "Cancelled", refunds: "Refund requests", all: "All",
} as const;
export type Filter = keyof typeof filters;
const asked = sql<boolean>`exists (select 1 from refund_requests r where r.store_id = orders.store_id and r.order_id = orders.id and r.status = 'open')`;
const inFilter: Record<Filter, SQL | undefined> = {
  open: inArray(orders.status, ["new", "accepted", "preparing", "ready", "sent"]),
  waiting: eq(orders.status, "waiting"),
  completed: eq(orders.status, "completed"),
  stopped: inArray(orders.status, ["cancelled", "expired"]),
  refunds: asked,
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
  const rows = await tx.select({ ...getTableColumns(orders), asked }).from(orders).where(where).orderBy(desc(orders.placedAt), desc(orders.number)).limit(ORDERS_ON_A_PAGE).offset((page - 1) * ORDERS_ON_A_PAGE);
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
    requests: await tx.select().from(refundRequests).where(eq(refundRequests.orderId, id)).orderBy(refundRequests.askedAt),
    /** Some of its goods are still counted as gone. */
    goodsOut: (await goodsOut(tx, id)).length > 0,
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
    if (needsMoney(to, order)) throw new StoreProblem(`Confirm the payment before you ${to === "sent" ? "send this out" : order.doneAt ? "mark this as done" : "hand this over"}.`);
    if (order.status === "sent" && isJob(order.style) && order.deliveredAt && +order.deliveredAt > Date.now() - ANSWER_DAYS * 86_400_000) throw new StoreProblem(`Your customer has ${ANSWER_DAYS} days to look at the work and answer. You can close it after that.`);
    if (to === "completed" && order.payment !== "paid") await takeMoney(tx, who, order, "cash");
    // Accepting an unpaid order does not stop its clock. Starting work on it does, and so does agreeing a booking.
    await tx.update(orders).set({ status: to, ...(to === "accepted" && !order.doneAt ? {} : { holdUntil: null }), ...(to === "completed" ? { closedAt: sql`now()` as never, holding: false } : {}),
      ...(order.style === "visit" && to === "preparing" ? { startedAt: sql`now()` as never } : {}),
      ...((order.style === "visit" && to === "completed") || (order.style === "shoot" && to === "preparing") ? { finishedAt: sql`now()` as never } : {}),
      // The clock on a job starts when the shop takes it on, and on pictures once they are taken.
      ...(order.days && ((order.style === "project" && to === "accepted") || (order.style === "shoot" && to === "preparing")) ? { dueAt: sql`now() + make_interval(days => ${order.days})` as never } : {}),
    }).where(eq(orders.id, id));
    await tx.insert(orderEvents).values({ storeId: who.storeId, orderId: id, what: to, actorId: who.personId });
    await record(tx, who.storeId, who.personId, "order.moved", { order: order.number, to: statusName({ ...order, status: to, declined: false }) });
    return { key: order.key, to };
  });

async function takeMoney(tx: Tx, who: Actor, order: typeof orders.$inferSelect, provider: "transfer" | "cash") {
  await tx.insert(payments).values({
    id: crypto.randomUUID(), storeId: who.storeId, orderId: order.id, provider, reference: `${provider}-${crypto.randomUUID()}`,
    amountMinor: order.totalMinor, currency: order.currency, status: "paid", confirmedBy: who.personId, paidAt: sql`now()` as never,
  });
  return receiveMoney(tx, order, who.personId);
}

/** Moves an appointment to another free time. The shop has agreed it with the customer. */
export const moveTime = (who: Actor, id: string, startsAt: string) =>
  asStore(who.storeId, async (tx) => {
    const order = await lock(tx, id);
    await moveIt(tx, order, startsAt, { actorId: who.personId, agreed: true });
    await record(tx, who.storeId, who.personId, "order.rebooked", { order: order.number });
    return order.key;
  }).catch((error) => {
    if (isTaken(error)) throw new StoreProblem(TAKEN);
    if (error instanceof CheckoutProblem) throw new StoreProblem(error.message);
    throw error;
  });

/** Someone has walked in. They get a place in the line, and a page of their own to follow it. */
export const addWalkIn = (who: Actor, w: { product: string; variant: string | null; name: string; phone: string }) =>
  asStore(who.storeId, async (tx) => {
    const { store, country } = await readStore(tx);
    const { lines, ...amounts } = await priceOrder(tx, { store, country }, [{ product: w.product, variant: w.variant, quantity: 1 }], null, "");
    if (styleOf(lines).style !== "visit" || lines[0]!.serviceAt === "customer") throw new StoreProblem("Choose something you do at your place, with a set length.");
    const id = crypto.randomUUID();
    const day = dayIn(country.timezone);
    const [order] = await tx.insert(orders).values({
      id, storeId: who.storeId, key: randomBytes(24).toString("base64url"), attempt: crypto.randomUUID(), source: "counter", status: "accepted", payment: "unpaid", method: "cash",
      name: w.name, phone: w.phone, pickup: true, currency: store.currency, ...amounts, holding: false, doneAt: "shop", style: "visit", lineAt: sql`now()` as never, minutes: lines[0]!.minutes, bookedFor: day,
      arrivedAt: sql`now()` as never, holdUntil: lineEnds((await readDiary(tx, who.storeId, "", true))!.rules, new Date()),
    }).returning({ number: orders.number });
    await tx.insert(orderLines).values(lines.map((l) => ({ ...l, storeId: who.storeId, orderId: id })));
    await tx.insert(orderEvents).values({ storeId: who.storeId, orderId: id, what: "walked_in", actorId: who.personId });
    await record(tx, who.storeId, who.personId, "order.walk_in", { order: order!.number });
    return id;
  }).catch((error) => {
    if (error instanceof CheckoutProblem) throw new StoreProblem(error.message);
    throw error;
  });

export interface Sale { attempt: string; wanted: Wanted[]; method: (typeof counterMethods)[number]; name: string; phone: string; expectedMinor: number }
/** Writes down goods sold in person: paid, handed over and out of stock, all at once. Asking twice with one attempt saves one sale. */
export async function sellInPerson(who: Actor, sale: Sale): Promise<string> {
  const earlier = () => asStore(who.storeId, async (tx) => (await tx.select({ id: orders.id }).from(orders).where(eq(orders.attempt, sale.attempt)))[0]?.id);
  const before = await earlier();
  if (before) return before;
  const id = crypto.randomUUID();
  try {
    await asStore(who.storeId, async (tx) => {
      const { store, country } = await readStore(tx);
      const { lines, ...amounts } = await priceOrder(tx, { store, country }, sale.wanted, null, "");
      if (amounts.totalMinor !== sale.expectedMinor) throw new StoreProblem("A price has changed since you opened this page. Refresh it and check the total.");
      const [order] = await tx.insert(orders).values({
        id, storeId: who.storeId, key: randomBytes(24).toString("base64url"), attempt: sale.attempt, source: "counter", status: "completed", payment: "paid", method: sale.method,
        name: sale.name || "Customer", phone: sale.phone, pickup: true, currency: store.currency, ...amounts, holding: false, paidAt: sql`now()` as never, closedAt: sql`now()` as never,
      }).returning({ number: orders.number });
      await tx.insert(orderLines).values(lines.map((l) => ({ ...l, storeId: who.storeId, orderId: id })));
      await takeStock(tx, who.storeId, id, lines);
      if (amounts.totalMinor)
        await tx.insert(payments).values({
          id: crypto.randomUUID(), storeId: who.storeId, orderId: id, provider: sale.method, reference: `${sale.method}-${crypto.randomUUID()}`,
          amountMinor: amounts.totalMinor, currency: store.currency, status: "paid", confirmedBy: who.personId, paidAt: sql`now()` as never,
        });
      await tx.insert(orderEvents).values({ storeId: who.storeId, orderId: id, what: "sold", actorId: who.personId });
      await record(tx, who.storeId, who.personId, "order.sold", { order: order!.number });
    });
  } catch (error) {
    if (error instanceof OutOfStock || error instanceof CheckoutProblem) throw new StoreProblem(error.message);
    if ((error as { cause?: { constraint?: string } }).cause?.constraint === "orders_store_id_attempt_key") {
      const first = await earlier();
      if (first) return first;
    }
    throw error;
  }
  return id;
}

/** Who carries a delivery the shop arranged. The customer sees it on their order page. */
export const nameRider = (who: Actor, id: string, name: string, phone: string) =>
  asStore(who.storeId, async (tx) => {
    const order = await lock(tx, id);
    if (order.riderBy !== "shop" || !isOpen(order.status)) throw new StoreProblem("The rider for this order can no longer be changed.");
    if (await isBooked(tx, id)) throw new StoreProblem("Someone on èki is asked to deliver this. Take that request back first.");
    await tx.update(orders).set({ riderName: name, riderPhone: phone }).where(eq(orders.id, id));
    await record(tx, who.storeId, who.personId, "order.rider", { order: order.number });
    return order.key;
  });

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
    await tx.update(orders).set({ payment: "unpaid", ...(order.status === "new" || order.status === "accepted" ? { holdUntil: sql`now() + interval '24 hours'` as never } : {}) }).where(eq(orders.id, id));
    await tx.insert(orderEvents).values({ storeId: who.storeId, orderId: id, what: "unclaimed", actorId: who.personId });
  });

/** Stops an order. A paid order, or one being worked on, needs a manager. */
export const stopOrder = (who: Actor, id: string, reason: string, restock: boolean) =>
  asStore(who.storeId, async (tx) => {
    const order = await lock(tx, id);
    if (order.status !== "waiting" && !isOpen(order.status)) throw new StoreProblem("This order is already closed.");
    if (order.status === "waiting") throw new StoreProblem("The customer may be paying right now. If they do not, it closes by itself in 15 minutes.");
    if (needsManager(order) && !can(who.role, "refunds.make")) throw new StoreProblem("Ask an owner or administrator to cancel this one.");
    // Saying no to an order nobody has started on is not the same as calling one off.
    const declined = order.status === "new";
    await release(tx, order, "cancelled", reason, { restock, actorId: who.personId, declined });
    await record(tx, who.storeId, who.personId, declined ? "order.declined" : "order.cancelled", { order: order.number, reason });
    return { key: order.key, paid: order.payment === "paid", declined };
  });

/** Writes a refund down. Online ones are sent afterwards; the others record money the shop has sent itself. `restock` puts back whatever is still out. */
export const writeRefund = (who: Actor, id: string, amountMinor: number, reason: string, restock = false) =>
  asStore(who.storeId, async (tx) => {
    if (!can(who.role, "refunds.make")) throw new StoreProblem("Ask an owner or administrator to make refunds.");
    const order = await lock(tx, id);
    const [payment] = await tx.select().from(payments).where(and(eq(payments.orderId, id), eq(payments.status, "paid"))).orderBy(payments.createdAt).limit(1);
    if (!payment || order.payment !== "paid") throw new StoreProblem("There is no payment to refund.");
    if (amountMinor <= 0 || amountMinor > order.totalMinor - order.refundedMinor) throw new StoreProblem("That is more than is left to refund.");
    const online = Boolean(gatewayFor(payment.provider));
    const refundId = crypto.randomUUID();
    await tx.insert(refunds).values({
      id: refundId, storeId: who.storeId, orderId: id, paymentId: payment.id, provider: online ? (payment.provider as "paystack") : "manual",
      reference: `refund-${refundId}`, amountMinor, reason, actorId: who.personId, status: online ? "pending" : "done",
    });
    await totalRefunds(tx, id);
    await tx.update(refundRequests).set({ status: "refunded", decidedAt: sql`now()` as never, actorId: who.personId }).where(and(eq(refundRequests.orderId, id), eq(refundRequests.status, "open")));
    if (restock && !isOpen(order.status)) {
      const out = await goodsOut(tx, id);
      if (out.length) await returnStock(tx, who.storeId, id, out, who.personId);
    }
    await tx.insert(orderEvents).values({ storeId: who.storeId, orderId: id, what: "refunded", actorId: who.personId, note: reason });
    await record(tx, who.storeId, who.personId, "order.refunded", { order: order.number });
    return { key: order.key, refundId: online ? refundId : null };
  });

/** Says no to a customer who asked for their money back. They see the answer. */
export const declineRefund = (who: Actor, id: string, answer: string) =>
  asStore(who.storeId, async (tx) => {
    if (!can(who.role, "refunds.make")) throw new StoreProblem("Ask an owner or administrator to answer this.");
    const order = await lock(tx, id);
    const done = await tx.update(refundRequests).set({ status: "declined", answer, decidedAt: sql`now()` as never, actorId: who.personId }).where(and(eq(refundRequests.orderId, id), eq(refundRequests.status, "open")));
    if (!done.rowCount) throw new StoreProblem("This request has already been answered. Refresh the page.");
    await tx.insert(orderEvents).values({ storeId: who.storeId, orderId: id, what: "refund_declined", actorId: who.personId, note: answer });
    await record(tx, who.storeId, who.personId, "order.refund_declined", { order: order.number });
    return order.key;
  });
