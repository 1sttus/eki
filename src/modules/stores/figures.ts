import { and, asc, desc, eq, isNotNull, isNull, lte, sql } from "drizzle-orm";
import type { Tx } from "@/db/client";
import { customers, orderLines, orders, products, productVariants, storeSettings } from "@/db/schema";

export const periods = { today: "Today", "7": "7 days", "30": "30 days", "90": "90 days", custom: "Choose dates" } as const;
export interface Period { key: keyof typeof periods; from: string; to: string }
const isDay = (v: unknown): v is string => typeof v === "string" && /^\d{4}-\d{2}-\d{2}$/.test(v) && !Number.isNaN(Date.parse(v)) && new Date(v).toISOString().startsWith(v);
const add = (day: string, n: number) => new Date(Date.parse(day) + n * 86_400_000).toISOString().slice(0, 10);
export const daysIn = (p: Period) => Math.round((Date.parse(p.to) - Date.parse(p.from)) / 86_400_000) + 1;

/** Days as the shop's own country counts them. Anything odd falls back to the last 30. */
export function readPeriod(query: Record<string, string | string[] | undefined>, timezone: string, now = new Date()): Period {
  const today = new Intl.DateTimeFormat("en-CA", { timeZone: timezone, year: "numeric", month: "2-digit", day: "2-digit" }).format(now);
  const { days, from, to } = query;
  if (days === "today") return { key: "today", from: today, to: today };
  if (days === "7" || days === "90") return { key: days, from: add(today, 1 - Number(days)), to: today };
  if (days === "custom" && isDay(from) && isDay(to) && from <= to && Date.parse(to) - Date.parse(from) <= 366 * 86_400_000) return { key: "custom", from, to };
  return { key: "30", from: add(today, -29), to: today };
}

/** Sales are payments received, less refunds, on the day the order was placed. Unpaid orders are counted but add no money. */
export async function readFigures(tx: Tx, period: Period, timezone: string) {
  // Named days, not grouped parameters, so PostgreSQL sees one expression.
  const day = sql<string>`to_char(${orders.placedAt} at time zone ${sql.raw(`'${timezone.replace(/[^\w/+-]/g, "")}'`)}, 'YYYY-MM-DD')`;
  const start = sql`(${period.from}::date)::timestamp at time zone ${timezone}`;
  const end = sql`(${period.to}::date + 1)::timestamp at time zone ${timezone}`;
  const within = sql`${orders.placedAt} >= ${start} and ${orders.placedAt} < ${end}`;
  const kept = sql`case when ${orders.payment} = 'paid' then ${orders.totalMinor} - ${orders.refundedMinor} else 0 end`;
  const real = sql`${orders.status} not in ('waiting','expired')`;
  const [sum] = await tx.select({
    sales: sql<string>`coalesce(sum(${kept}), 0)`, refunded: sql<string>`coalesce(sum(${orders.refundedMinor}), 0)`,
    paid: sql<number>`(count(*) filter (where ${orders.payment} = 'paid'))::int`,
    total: sql<number>`(count(*) filter (where ${real}))::int`,
    pending: sql<number>`(count(*) filter (where ${orders.status} in ('new','accepted','preparing','ready','sent')))::int`,
    completed: sql<number>`(count(*) filter (where ${orders.status} = 'completed'))::int`,
    cancelled: sql<number>`(count(*) filter (where ${orders.status} = 'cancelled'))::int`,
  }).from(orders).where(within);
  const daily = await tx.select({ day, sales: sql<string>`sum(${kept})`, orders: sql<number>`(count(*) filter (where ${real}))::int` }).from(orders).where(within).groupBy(day);
  const byDay = new Map(daily.map((d) => [d.day, d]));
  const top = await tx.select({ id: orderLines.productId, name: sql<string>`max(${orderLines.name})`, sold: sql<number>`sum(${orderLines.quantity})::int`, money: sql<string>`sum(${orderLines.quantity} * ${orderLines.priceMinor})` })
    .from(orderLines).innerJoin(orders, eq(orders.id, orderLines.orderId)).where(and(within, eq(orders.payment, "paid"), sql`${orders.status} not in ('cancelled','expired')`))
    .groupBy(orderLines.productId).orderBy(desc(sql`sum(${orderLines.quantity})`), desc(sql`sum(${orderLines.quantity} * ${orderLines.priceMinor})`)).limit(5);
  return {
    ...sum!, sales: Number(sum!.sales), refunded: Number(sum!.refunded),
    days: Array.from({ length: daysIn(period) }, (_, i) => { const d = add(period.from, i); return { day: d, sales: Number(byDay.get(d)?.sales ?? 0), orders: byDay.get(d)?.orders ?? 0 }; }),
    top: top.map((t) => ({ ...t, money: Number(t.money) })),
  };
}

/** Products, sizes and colours at or under the shop's own low mark. */
export async function lowStock(tx: Tx, limit = 100) {
  const [settings] = await tx.select({ low: storeSettings.lowStock }).from(storeSettings);
  const low = settings?.low ?? 0;
  const live = and(isNull(products.deletedAt), eq(products.hidden, false));
  const plain = await tx.select({ id: products.id, name: products.name, choices: sql<string>`''`, stock: products.stock }).from(products)
    .where(and(live, isNotNull(products.stock), lte(products.stock, low), sql`not exists (select 1 from product_variants v where v.product_id = ${products.id} and v.removed_at is null)`)).orderBy(asc(products.stock)).limit(limit);
  const parts = await tx.select({ id: products.id, name: products.name, choices: sql<string>`array_to_string(${productVariants.choices}, ', ')`, stock: productVariants.stock }).from(productVariants)
    .innerJoin(products, eq(products.id, productVariants.productId)).where(and(live, isNull(productVariants.removedAt), isNotNull(productVariants.stock), lte(productVariants.stock, low))).orderBy(asc(productVariants.stock)).limit(limit);
  return [...plain, ...parts].sort((a, b) => a.stock! - b.stock!).slice(0, limit);
}

const spent = sql<string>`coalesce(sum(case when ${orders.payment} = 'paid' then ${orders.totalMinor} - ${orders.refundedMinor} else 0 end), 0)`;
export const CUSTOMERS_ON_A_PAGE = 30;
export async function listCustomers(tx: Tx, q = "", page = 1, limit = CUSTOMERS_ON_A_PAGE) {
  const like = `%${q.replace(/[\\%_]/g, "\\$&")}%`;
  const digits = q.replace(/\D/g, "").replace(/^0/, "");
  const where = q ? sql`(${customers.name} ilike ${like} or ${customers.email} ilike ${like} ${digits.length >= 4 ? sql`or ${customers.phoneKey} like ${`%${digits}%`}` : sql``})` : undefined;
  const rows = await tx.select({
    id: customers.id, name: customers.name, phone: customers.phone, email: customers.email, createdAt: customers.createdAt,
    orders: sql<number>`(count(${orders.id}) filter (where ${orders.status} not in ('waiting','expired','cancelled')))::int`, spent, last: sql<string | null>`max(${orders.placedAt})`,
  }).from(customers).leftJoin(orders, eq(orders.customerId, customers.id)).where(where)
    .groupBy(customers.storeId, customers.id).orderBy(sql`max(${orders.placedAt}) desc nulls last`).limit(limit).offset((page - 1) * limit);
  const [total] = await tx.select({ n: sql<number>`count(*)::int` }).from(customers).where(where);
  return { rows: rows.map((r) => ({ ...r, spent: Number(r.spent), last: r.last ? new Date(r.last) : null })), total: total!.n };
}
