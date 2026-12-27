import { createHash } from "node:crypto";
import { and, eq, inArray, ne, sql } from "drizzle-orm";
import { asCheckout, asStore, type Tx } from "@/db/client";
import { notices, orderEvents, orderLines, orders, paymentMessages, payments, refunds, storeSettings } from "@/db/schema";
import { env } from "@/lib/env";
import { shopUrl } from "@/lib/shop-url";
import { deliverMail, tidyMail } from "@/modules/mail/outbox";
import { bookedAtOnce, CheckoutProblem, expireOrder, isTaken, moneyIn, orderForCustomer, readShop, release } from "@/modules/orders/checkout";
import { OutOfStock, takeStock } from "@/modules/orders/stock";
import { tell } from "@/modules/orders/messages";
import { GatewayRefused, GatewaySilent, isGatewayError, type RefundState, type Said } from "./gateway";
import { gatewayFor } from "./gateways";

type Order = typeof orders.$inferSelect;

/** Opens the payment page for an order that is waiting, and gives the address to send the customer to. */
export async function startPayment(storeId: string, key: string): Promise<string> {
  const found = await orderForCustomer(storeId, key);
  if (!found?.payment || found.order.status !== "waiting") throw new CheckoutProblem("This order is not waiting for payment.");
  const { order, payment, shop } = found;
  if (payment.url) return payment.url;
  const gateway = gatewayFor(payment.provider);
  if (!gateway || !shop.settings.paystackSubaccount) throw new CheckoutProblem("This shop cannot take online payment at the moment.");
  try {
    const url = await gateway.start({
      email: order.email, amountMinor: order.totalMinor, currency: order.currency, reference: payment.reference, orderNumber: order.number,
      shopAccount: shop.settings.paystackSubaccount, callbackUrl: shopUrl(shop.slug, `/order/${key}`),
    });
    await asCheckout(storeId, key, (tx) => tx.update(payments).set({ url }).where(eq(payments.id, payment.id)));
    return url;
  } catch (error) {
    if (!isGatewayError(error)) throw error;
    console.error(`${gateway.label} would not start a payment:`, error.message);
    // Nobody has been charged, because nobody was given a page to pay on.
    await asCheckout(storeId, key, async (tx) => {
      const [now] = await tx.select().from(orders).for("update");
      if (now?.status !== "waiting") return;
      await tx.update(payments).set({ status: "failed", problem: error.message.slice(0, 200) }).where(eq(payments.id, payment.id));
      await release(tx, now, "cancelled", "Online payment could not start");
    });
    throw new CheckoutProblem("Online payment is not working right now. Choose another way to pay, or try again in a few minutes.");
  }
}

/**
 * Money has arrived for this order. Marks it paid, and brings back an order that ran out of time if its goods are
 * still there. The caller holds the lock on the order.
 */
export async function receiveMoney(tx: Tx, order: Order, actorId: string | null) {
  const atOnce = async () => bookedAtOnce({ style: order.style, doneAt: order.doneAt, line: Boolean(order.lineAt) }, (await tx.select({ instant: storeSettings.instant }).from(storeSettings))[0]!.instant);
  let status = order.status === "waiting" ? ((await atOnce()) ? ("accepted" as const) : ("new" as const)) : order.status;
  let holding = order.holding;
  // An appointment whose time has gone by cannot be kept.
  if (order.status === "expired" && !(order.startsAt && +order.startsAt < Date.now())) {
    const lines = await tx.select().from(orderLines).where(eq(orderLines.orderId, order.id));
    try {
      const next = (await atOnce()) ? "accepted" : "new";
      await tx.transaction(async (inner) => {
        await takeStock(inner as Tx, order.storeId, order.id, lines);
        // An appointment takes its time back here, if nobody else has it by now.
        if (order.startsAt) await inner.update(orders).set({ status: next }).where(eq(orders.id, order.id));
      });
      status = next;
      holding = true;
    } catch (error) {
      if (!(error instanceof OutOfStock) && !isTaken(error)) throw error;
    }
  }
  const stopped = status === "expired" || status === "cancelled";
  await tx.update(orders).set({ payment: "paid", paidAt: sql`now()`, holdUntil: null, status, holding, ...(stopped ? {} : { closedAt: null }) }).where(eq(orders.id, order.id));
  await tx.insert(orderEvents).values({ storeId: order.storeId, orderId: order.id, what: "paid", actorId });
  return { status, stopped };
}

/**
 * Asks the payment company what happened to a payment and records the answer. Safe to call any number of times, from
 * the customer's return, the company's message and the regular check, even all at once.
 */
export async function confirmPayment(reference: string): Promise<"paid" | "already" | "waiting" | "review" | "unknown"> {
  const [place] = (await asCheckout("", "", (tx) => tx.execute<{ store_id: string; key: string }>(sql`select * from order_by_payment(${reference})`))).rows;
  if (!place) return "unknown";
  const before = await asCheckout(place.store_id, place.key, (tx) => tx.select().from(payments).where(eq(payments.reference, reference)));
  if (before[0]?.status !== "started") return before[0]?.status === "paid" ? "already" : "review";
  const gateway = gatewayFor(before[0].provider);
  if (!gateway) return "unknown";
  let said: Said;
  try {
    said = await gateway.look(reference);
  } catch (error) {
    // A payment page that was never opened is unknown to the company.
    if (!isGatewayError(error)) throw error;
    await asCheckout(place.store_id, place.key, (tx) => tx.update(payments).set({ checkedAt: sql`now()` }).where(eq(payments.reference, reference)));
    return "waiting";
  }
  const result = await asCheckout(place.store_id, place.key, async (tx) => {
    const [order] = await tx.select().from(orders).for("update");
    const [payment] = await tx.select().from(payments).where(eq(payments.reference, reference));
    if (!order || !payment) return "unknown";
    if (payment.status !== "started") return payment.status === "paid" ? "already" : "review";
    const mine = eq(payments.id, payment.id);
    if (!said.paid) {
      await tx.update(payments).set({ checkedAt: sql`now()` }).where(mine);
      return "waiting";
    }
    const facts = { providerId: said.id, channel: said.channel, feeMinor: said.feeMinor, checkedAt: sql`now()`, paidAt: sql`now()` };
    const problem = said.reference !== reference ? "The reference does not match" : said.currency !== payment.currency ? `Paid in ${said.currency}` : said.amountMinor !== payment.amountMinor ? "The amount does not match" : "";
    const shop = (await readShop(tx))!;
    if (problem) {
      await tx.update(payments).set({ ...facts, status: "review", problem }).where(mine);
      await tx.insert(notices).values({ storeId: order.storeId, kind: "problem", text: `A payment for order ${order.number} needs checking. ${problem}. Do not send the goods yet.`, orderId: order.id });
      return "review";
    }
    await tx.update(payments).set({ ...facts, status: "paid" }).where(mine);
    const { stopped } = await receiveMoney(tx, order, null);
    const total = moneyIn(shop.country, order.totalMinor, order.currency);
    await tx.insert(notices).values(stopped
      ? { storeId: order.storeId, kind: "problem", text: `${order.name} paid ${total} for order ${order.number} after it closed. Refund it, or agree something else with them.`, orderId: order.id }
      : { storeId: order.storeId, kind: "payment", text: `Order ${order.number} from ${order.name} is paid, ${total}`, orderId: order.id });
    return "paid";
  });
  if (result === "paid" || result === "review") await tell(place.store_id, place.key, result);
  return result;
}

/** Saves a genuine message once. Returns null for one we already have. */
export async function saveMessage(body: Buffer, event: string, reference: string) {
  const digest = createHash("sha256").update(body).digest("hex");
  const [saved] = await asCheckout("", "", (tx) => tx.insert(paymentMessages).values({ digest, event: event.slice(0, 60), reference: reference.slice(0, 100) }).onConflictDoNothing().returning({ id: paymentMessages.id }));
  return saved?.id ?? null;
}
export async function handleMessage(id: number, event: string, reference: string) {
  if (event === "charge.success") await confirmPayment(reference);
  if (event.startsWith("refund.")) await checkRefunds(reference);
  await asCheckout("", "", (tx) => tx.update(paymentMessages).set({ handledAt: sql`now()` }).where(eq(paymentMessages.id, id)));
}

/** Keeps the order's own figure in step with its refunds. Call with the order locked. */
export async function totalRefunds(tx: Tx, orderId: string) {
  const [sum] = await tx.select({ n: sql<string>`coalesce(sum(${refunds.amountMinor}), 0)` }).from(refunds).where(and(eq(refunds.orderId, orderId), ne(refunds.status, "failed")));
  await tx.update(orders).set({ refundedMinor: Number(sum!.n) }).where(eq(orders.id, orderId));
}

/** Asks the payment company for a refund already written down as pending. The reference stops it from ever being made twice. */
export async function sendRefund(storeId: string, refundId: string) {
  const found = await asStore(storeId, async (tx) => (await tx.select({ refund: refunds, payment: payments.reference, provider: payments.provider }).from(refunds).innerJoin(payments, eq(payments.id, refunds.paymentId)).where(eq(refunds.id, refundId)))[0]);
  if (!found || found.refund.status !== "pending") return null;
  const gateway = gatewayFor(found.provider);
  if (!gateway) return null;
  try {
    await gateway.refund(found.payment, found.refund.amountMinor, found.refund.reference, found.refund.reason || "Refund");
    return null;
  } catch (error) {
    // Already made, or no clear answer. The regular check settles both.
    if (error instanceof GatewaySilent || (error instanceof GatewayRefused && error.status === 409)) return null;
    if (!(error instanceof GatewayRefused)) throw error;
    await asStore(storeId, async (tx) => {
      await tx.select({ id: orders.id }).from(orders).where(eq(orders.id, found.refund.orderId)).for("update");
      await tx.update(refunds).set({ status: "failed" }).where(eq(refunds.id, refundId));
      await totalRefunds(tx, found.refund.orderId);
    });
    return `${gateway.label} did not accept the refund: ${error.message}`;
  }
}

/** Brings the refunds of one payment up to date with the company that took it. */
export async function checkRefunds(paymentReference: string) {
  const [place] = (await asCheckout("", "", (tx) => tx.execute<{ store_id: string; key: string }>(sql`select * from order_by_payment(${paymentReference})`))).rows;
  if (!place) return;
  const open = (await asCheckout(place.store_id, place.key, (tx) => tx.select().from(refunds).where(and(ne(refunds.provider, "manual"), inArray(refunds.status, ["pending", "attention"])))));
  for (const r of open) {
    const gateway = gatewayFor(r.provider);
    if (!gateway) continue;
    let status: RefundState | null;
    try {
      status = await gateway.lookRefund(r.reference);
      // The first request never arrived. Send it again under the same reference.
      status ??= await gateway.refund(paymentReference, r.amountMinor, r.reference, r.reason || "Refund");
    } catch (error) {
      console.error("Could not check a refund:", (error as Error).message);
      continue;
    }
    if (status === r.status) continue;
    await asCheckout(place.store_id, place.key, async (tx) => {
      const [order] = await tx.select().from(orders).for("update");
      const changed = await tx.update(refunds).set({ status }).where(and(eq(refunds.id, r.id), eq(refunds.status, r.status)));
      if (!changed.rowCount || !order) return;
      await totalRefunds(tx, order.id);
      if (status === "failed" || status === "attention")
        await tx.insert(notices).values({ storeId: order.storeId, kind: "problem", text: status === "failed" ? `The refund for order ${order.number} did not go through. Try again, or send the money another way.` : `${gateway.label} needs ${order.name}'s bank details to refund order ${order.number}.`, orderId: order.id });
    });
  }
}

/** Closes one order if its time to pay is up, and tells its customer. */
export async function closeLate(storeId: string, key: string) {
  if (await expireOrder(storeId, key)) await tell(storeId, key, "expired");
}

/** Closes orders whose time to pay is up. A payment that did go through is found first. */
export async function closeOverdue(storeId: string | null) {
  const due = (await asCheckout("", "", (tx) => tx.execute<{ store_id: string; key: string }>(sql`select * from orders_past_hold(${storeId})`))).rows;
  for (const { store_id, key } of due) {
    const [payment] = await asCheckout(store_id, key, (tx) => tx.select().from(payments).where(eq(payments.status, "started")));
    if (payment) await confirmPayment(payment.reference);
    await closeLate(store_id, key);
  }
  return due.length;
}

/** The regular check, for messages that never arrived. Anyone may ask for it: it only looks, and never more often than needed. */
export async function sweep() {
  const mine = await asCheckout("", "", (tx) => tx.execute(sql`update chores set last_at = now() where name = 'payments' and last_at < now() - interval '4 minutes'`));
  if (!mine.rowCount) return null;
  const list = (query: ReturnType<typeof sql>) => asCheckout("", "", async (tx) => (await tx.execute<{ reference: string }>(query)).rows.map((r) => r.reference));
  const started = env.paystackKey ? await list(sql`select * from payments_to_check()`) : [];
  for (const reference of started) await confirmPayment(reference);
  const refunded = env.paystackKey ? await list(sql`select * from refunds_to_check()`) : [];
  for (const reference of refunded) await checkRefunds(reference);
  const closed = await closeOverdue(null);
  await asCheckout("", "", (tx) => tx.execute(sql`select forget_visitors()`));
  await asCheckout("", "", (tx) => tx.execute(sql`select forget_files()`));
  await deliverMail();
  await tidyMail();
  return { payments: started.length, refunds: refunded.length, closed };
}

const tidied = new Map<string, number>();
/** Puts goods back on the shelf after an unpaid order's time is up, at most once a minute for each shop. */
export async function tidyShop(storeId: string) {
  if (Date.now() - (tidied.get(storeId) ?? 0) < 60_000) return;
  if (tidied.size > 5000) tidied.clear();
  tidied.set(storeId, Date.now());
  await closeOverdue(storeId).catch((error) => console.error("Could not close overdue orders:", error));
}
