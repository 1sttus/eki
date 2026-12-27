import { eq, gte, sql } from "drizzle-orm";
import { asPublic, type Tx } from "@/db/client";
import { countries, daysOff, storeProfiles, stores, storeSettings } from "@/db/schema";
import { dayOf, freeTimes, lineNow, moment, plus, type Entry, type Rules } from "./diary";
import { dayIn } from "./ways";

export interface Diary { rules: Rules; entries: Entry[] }
type Row = { starts_at: string | Date | null; line_at: string | Date | null; minutes: number; travel_minutes: number; started_at: string | Date | null; chair: number | null; arrived: boolean; mine: boolean };
const date = (v: string | Date | null) => (v === null ? null : new Date(v));

/** When a shop works and when it is taken. Works for a visitor, a customer with an order's key, and the shop itself. */
export async function readDiary(tx: Tx, storeId: string, key = "", onlyToday = false): Promise<Diary | null> {
  const [found] = await tx.select({
    timezone: countries.timezone, hours: storeProfiles.hours, chairs: storeSettings.chairs, slotMinutes: storeSettings.slotMinutes, noticeMinutes: storeSettings.noticeMinutes, bookDays: storeSettings.bookDays,
    walkIns: storeSettings.walkIns, lineShutOn: storeSettings.lineShutOn, visitTravelMinutes: storeSettings.visitTravelMinutes,
  }).from(stores).innerJoin(storeProfiles, eq(storeProfiles.storeId, stores.id)).innerJoin(storeSettings, eq(storeSettings.storeId, stores.id)).innerJoin(countries, eq(countries.code, stores.country)).where(eq(stores.id, storeId));
  if (!found) return null;
  const today = dayIn(found.timezone);
  const off = (await tx.select({ day: daysOff.day }).from(daysOff).where(sql`${eq(daysOff.storeId, storeId)} and ${gte(daysOff.day, today)}`)).map((d) => d.day);
  // From yesterday, for a shop that is still open after midnight.
  const from = moment(dayIn(found.timezone, -1), 0, found.timezone), to = moment(onlyToday ? dayIn(found.timezone, 1) : dayIn(found.timezone, found.bookDays + 2), 0, found.timezone);
  const { rows } = await tx.execute<Row>(sql`select * from shop_diary(${storeId}, ${from.toISOString()}, ${to.toISOString()}, ${key})`);
  return {
    rules: { ...found, daysOff: off },
    entries: rows.map((r) => ({ startsAt: date(r.starts_at), lineAt: date(r.line_at), minutes: Number(r.minutes), travelMinutes: Number(r.travel_minutes), startedAt: date(r.started_at), chair: r.chair, arrived: r.arrived, mine: r.mine })),
  };
}

/** Whether this exact moment is one of the free times. Answers with its day and clock time in the shop. */
export function readSlot(diary: Diary, startsAt: string, need: { minutes: number; travelMinutes: number }, now = new Date()) {
  const at = new Date(startsAt);
  if (isNaN(+at)) return null;
  const others = diary.entries.filter((e) => !e.mine);
  // A shop that is open past midnight has times that belong to the day before.
  for (const day of [dayOf(at, diary.rules.timezone), dayOf(plus(at, -1440), diary.rules.timezone)]) {
    const slot = freeTimes(diary.rules, others, need, now, day)[0]?.times.find((t) => t.at === at.toISOString());
    if (slot) return { at, day: dayOf(at, diary.rules.timezone), time: slot.time };
  }
  return null;
}

/** The line at an open shop as anyone may see it. Null when it has none to show. */
export const publicLine = (storeId: string, minutes: number) =>
  asPublic(async (tx) => { const diary = await readDiary(tx, storeId, "", true); return diary && diary.rules.walkIns ? lineNow(diary.rules, diary.entries, minutes, new Date()) : null; });
