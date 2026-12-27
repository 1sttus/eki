import { and, asc, eq, inArray, isNotNull, isNull, or, sql } from "drizzle-orm";
import type { Tx } from "@/db/client";
import { orderLines, orders, products, productVariants, storeSettings } from "@/db/schema";
import { dayOf, openNow, planLine, type Entry, type Rules } from "./diary";
import { readDiary } from "./schedule";

export type Booked = typeof orders.$inferSelect & { what: string; asked: boolean };
export interface Turn { order: Booked; begins: Date; ends: Date; serving: boolean }

/** Everything a service shop has in hand: who is here and next, who still needs an answer, what is booked, and jobs by their due date. */
export async function readBoard(tx: Tx, storeId: string, now = new Date()) {
  const { rules } = (await readDiary(tx, storeId, "", true))! as { rules: Rules };
  const rows = await tx.select().from(orders).where(and(isNotNull(orders.style), inArray(orders.status, ["new", "accepted", "preparing", "sent"]))).orderBy(asc(orders.placedAt)).limit(500);
  const lines = rows.length ? await tx.select().from(orderLines).where(inArray(orderLines.orderId, rows.map((o) => o.id))) : [];
  const live: Booked[] = rows.map((o) => ({ ...o, asked: o.status === "new", what: lines.filter((l) => l.orderId === o.id).map((l) => `${l.quantity > 1 ? `${l.quantity} x ` : ""}${l.name}${l.choices ? `, ${l.choices}` : ""}`).join(" and ") }));
  const today = dayOf(now, rules.timezone), open = openNow(rules, now);
  const timed = live.filter((o) => (o.style === "visit" || o.style === "shoot") && !o.finishedAt && (o.startsAt || o.lineAt));
  const isToday = (o: Booked) => Boolean(o.lineAt) || o.status === "preparing" || dayOf(o.startsAt!, rules.timezone) <= today || (open && +o.startsAt! < +open.to);
  const entries = new Map<Entry, Booked>(timed.filter((o) => isToday(o) && !o.asked).map((o) => [{ startsAt: o.startsAt, lineAt: o.lineAt, minutes: o.minutes!, travelMinutes: o.travelMinutes, startedAt: o.startedAt, chair: o.chair, arrived: Boolean(o.arrivedAt) }, o]));
  const turns: Turn[] = planLine([...entries.keys()], rules.chairs, now).map((p) => ({ order: entries.get(p.entry)!, begins: p.begins, ends: p.ends, serving: p.serving }));
  const seen = new Set(turns.map((t) => t.order.id));
  const by = (o: Booked) => +(o.dueAt ?? o.placedAt);
  return {
    rules, today, now, open: Boolean(open), shut: rules.lineShutOn === (open?.day ?? today),
    turns,
    /** Their time has gone by and nobody said what happened. */
    missed: timed.filter((o) => isToday(o) && !o.asked && !seen.has(o.id)),
    asking: live.filter((o) => o.asked),
    later: timed.filter((o) => !isToday(o) && !o.asked).sort((a, b) => +a.startsAt! - +b.startsAt!),
    jobs: live.filter((o) => !o.asked && ((o.style === "project" && o.status === "accepted") || (o.style === "shoot" && o.status === "preparing"))).sort((a, b) => by(a) - by(b)),
    delivered: live.filter((o) => o.status === "sent" && o.style !== "visit"),
  };
}

/** What someone who walks in can be given. */
export async function walkInServices(tx: Tx) {
  const found = await tx.select({ id: products.id, name: products.name, minutes: products.minutes, variant: productVariants.id, choices: productVariants.choices, long: productVariants.minutes })
    .from(products).leftJoin(productVariants, and(eq(productVariants.productId, products.id), isNull(productVariants.removedAt)))
    .where(and(eq(products.style, "visit"), inArray(products.serviceAt, ["shop", "either"]), isNull(products.deletedAt), eq(products.hidden, false))).orderBy(asc(products.createdAt), asc(productVariants.sort)).limit(200);
  return found.map((p) => ({ value: p.variant ? `${p.id}.${p.variant}` : p.id, name: [p.name, ...(p.choices ?? [])].join(", "), minutes: p.long ?? p.minutes! }));
}

/** Whether a shop works by appointment or by the job, and so needs the page for it. */
export const worksBySlot = async (tx: Tx) =>
  Boolean((await tx.select({ id: products.id }).from(products).where(and(isNotNull(products.style), isNull(products.deletedAt))).limit(1)).length
    || (await tx.select({ id: orders.id }).from(orders).where(and(isNotNull(orders.style), or(eq(orders.status, "new"), eq(orders.status, "accepted"), eq(orders.status, "preparing")))).limit(1)).length);
export const diarySaved = async (tx: Tx) => (await tx.select({ at: storeSettings.diarySavedAt, days: sql<boolean>`exists (select 1 from products where style in ('visit', 'shoot') and deleted_at is null)` }).from(storeSettings))[0]!;
