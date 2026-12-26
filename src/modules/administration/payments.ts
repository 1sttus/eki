import { desc, eq, inArray, max, ne, and, count } from "drizzle-orm";
import { asAdmin } from "@/db/client";
import { chores, mails, orders, paymentMessages, payments, refunds, stores } from "@/db/schema";

const PAGE = 50;
/** Whether money and messages are moving, and anything that needs a person. */
export const paymentsOverview = () =>
  asAdmin(async (tx) => {
    const shop = { store: stores.name, storeId: stores.id, order: orders.number, currency: orders.currency };
    const [check] = await tx.select({ at: chores.lastAt }).from(chores).where(eq(chores.name, "payments"));
    const [message] = await tx.select({ at: max(paymentMessages.receivedAt) }).from(paymentMessages);
    const [sent] = await tx.select({ at: max(mails.sentAt), n: count(mails.sentAt) }).from(mails);
    return {
      checkedAt: check?.at ?? null, messageAt: message?.at ?? null, sentAt: sent?.at ?? null, sent: sent?.n ?? 0,
      payments: await tx.select({ id: payments.id, reference: payments.reference, provider: payments.provider, amountMinor: payments.amountMinor, problem: payments.problem, at: payments.createdAt, ...shop })
        .from(payments).innerJoin(orders, eq(orders.id, payments.orderId)).innerJoin(stores, eq(stores.id, payments.storeId)).where(eq(payments.status, "review")).orderBy(desc(payments.createdAt)).limit(PAGE),
      refunds: await tx.select({ id: refunds.id, reference: refunds.reference, provider: refunds.provider, amountMinor: refunds.amountMinor, status: refunds.status, at: refunds.createdAt, ...shop })
        .from(refunds).innerJoin(orders, eq(orders.id, refunds.orderId)).innerJoin(stores, eq(stores.id, refunds.storeId)).where(and(ne(refunds.provider, "manual"), inArray(refunds.status, ["failed", "attention"]))).orderBy(desc(refunds.createdAt)).limit(PAGE),
      mails: await tx.select({ id: mails.id, to: mails.toAddress, subject: mails.subject, status: mails.status, tries: mails.tries, problem: mails.problem, at: mails.createdAt, store: stores.name })
        .from(mails).leftJoin(stores, eq(stores.id, mails.storeId)).where(ne(mails.status, "sent")).orderBy(desc(mails.createdAt)).limit(PAGE),
    };
  });
