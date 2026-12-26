import { and, eq, inArray, lt, sql } from "drizzle-orm";
import { asCheckout } from "@/db/client";
import { mails } from "@/db/schema";
import { env } from "@/lib/env";
import { send, type Mail } from "./send";

/** Minutes to wait after each try. The last one is about two days after the first. */
const waits = [2, 5, 30, 120, 360, 720, 1440];
const AT_ONCE = 20;
export interface Queued extends Mail { storeId: string; orderId: string; once: string | null }

/** Writes emails down before anything is sent, so that none is lost if sending fails. Gives the ones that are new. */
export async function queueMail(list: Queued[]): Promise<string[]> {
  // With email off nothing is kept, or switching it on would send old news.
  if (!env.resendKey || !list.length) return [];
  const rows = await asCheckout("", "", (tx) => tx.insert(mails).values(list.map((m) => ({
    storeId: m.storeId, orderId: m.orderId, once: m.once, toAddress: m.to, fromName: m.from ?? "", replyTo: m.replyTo ?? "",
    subject: m.subject.slice(0, 300), lines: m.lines, linkText: m.link?.text, linkUrl: m.link?.url,
  }))).onConflictDoNothing().returning({ id: mails.id }));
  return rows.map((r) => r.id);
}

/** Sends what is due, or only the emails named. Each is claimed first, so two copies of the app never both send it. */
export async function deliverMail(only?: string[]) {
  if (!env.resendKey || only?.length === 0) return 0;
  const due = await asCheckout("", "", (tx) => tx.update(mails)
    .set({ tries: sql`${mails.tries} + 1`, nextAt: sql`now() + make_interval(mins => (array[${sql.raw(waits.join(","))}])[least(${mails.tries} + 1, ${sql.raw(String(waits.length))})])` })
    .where(inArray(mails.id, tx.select({ id: mails.id }).from(mails)
      .where(and(eq(mails.status, "waiting"), sql`${mails.nextAt} <= now()`, only ? inArray(mails.id, only) : undefined)).orderBy(mails.nextAt).limit(AT_ONCE).for("update", { skipLocked: true })))
    .returning());
  let sent = 0;
  await Promise.all(due.map(async (m) => {
    const answer = await send({ to: m.toAddress, from: m.fromName, replyTo: m.replyTo, subject: m.subject, lines: m.lines, link: m.linkUrl ? { text: m.linkText ?? "", url: m.linkUrl } : undefined }, m.id);
    if (answer.ok) sent++;
    else console.error("Email was not sent:", answer.problem);
    await asCheckout("", "", (tx) => tx.update(mails).set(answer.ok
      ? { status: "sent", sentAt: sql`now()`, providerId: answer.id, problem: "", lines: [], linkText: null, linkUrl: null }
      : { problem: answer.problem, ...(answer.final || m.tries > waits.length ? { status: "failed" as const } : {}) }).where(eq(mails.id, m.id)));
  }));
  return sent;
}

/** Old news is not sent late, and nothing is kept for more than a month. */
export const tidyMail = () =>
  asCheckout("", "", async (tx) => {
    await tx.update(mails).set({ status: "failed", problem: sql`case when ${mails.problem} = '' then 'Not sent in time' else ${mails.problem} end` }).where(and(eq(mails.status, "waiting"), lt(mails.createdAt, sql`now() - interval '3 days'`)));
    await tx.delete(mails).where(lt(mails.createdAt, sql`now() - interval '30 days'`));
  });

export const forgetMail = (orderIds: string[]) => asCheckout("", "", (tx) => tx.delete(mails).where(inArray(mails.orderId, orderIds)));
