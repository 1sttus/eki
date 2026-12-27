import { sql } from "drizzle-orm";
import { asPerson } from "@/db/client";
import { formatMoney } from "@/lib/money";
import { bookedText, type DoneAt, type Style } from "./ways";
import type { Method, Status } from "./workflow";

interface Row extends Record<string, unknown> {
  key: string; number: number; placed_at: Date | string; status: Status; payment: string; method: Method; pickup: boolean; total_minor: string; refunded_minor: string; currency: string;
  store_name: string; slug: string | null; items: string | null; decimals: number; locale: string; timezone: string; style: Style | null; line_at: string | Date | null; due_at: string | Date | null; declined: boolean; asked: boolean; done_at: DoneAt | null; booked: string | null; booked_time: string;
}
/** What a signed-in person has ordered from any shop. The database function knows who is asking and shows only theirs. */
export const listMyOrders = (personId: string) =>
  asPerson(personId, async (tx) =>
    (await tx.execute<Row>(sql`select o.*, o.booked_for::text as booked, n.currency_decimals as decimals, n.locale, n.timezone from my_orders() o join countries n on n.code = o.country order by o.placed_at desc`)).rows.map((r) => ({
      key: r.key, number: r.number, status: r.status, payment: r.payment, method: r.method, pickup: r.pickup, doneAt: r.done_at, style: r.style, lineAt: r.line_at === null ? null : new Date(r.line_at),
      due: r.due_at === null ? "" : new Intl.DateTimeFormat(r.locale, { weekday: "short", day: "numeric", month: "short", timeZone: r.timezone }).format(new Date(r.due_at)), booked: bookedText({ bookedFor: r.booked, bookedTime: r.booked_time }, r.locale), declined: r.declined, asked: r.asked, totalMinor: Number(r.total_minor), refundedMinor: Number(r.refunded_minor),
      shop: r.store_name, slug: r.slug, items: r.items ?? "", total: formatMoney(Number(r.total_minor), r.currency, r.decimals, r.locale),
      placed: new Intl.DateTimeFormat(r.locale, { day: "numeric", month: "short", year: "numeric", timeZone: r.timezone }).format(new Date(r.placed_at)),
    })));
