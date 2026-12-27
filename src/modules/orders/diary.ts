// When a shop is free, and how long its line is. Nothing here reads the database, so the same sums run everywhere.
import type { Hours } from "@/db/schema";
import { dayIn } from "./ways";

/** One person's visit, without saying whose it is. */
export interface Entry { startsAt: Date | null; lineAt: Date | null; minutes: number; travelMinutes: number; startedAt: Date | null; chair: number | null; arrived?: boolean; mine?: boolean }
export interface Rules { timezone: string; hours: Hours | null; daysOff: string[]; chairs: number; slotMinutes: number; noticeMinutes: number; bookDays: number; walkIns: boolean; lineShutOn: string | null; visitTravelMinutes: number }

const MINUTE = 60_000;
export const plus = (at: Date, minutes: number) => new Date(+at + minutes * MINUTE);
const minuteOf = (time: string) => Number(time.slice(0, 2)) * 60 + Number(time.slice(3));

/** The moment a clock in `timezone` shows this many minutes after midnight on this day. */
export function moment(day: string, minutes: number, timezone: string) {
  const wanted = Date.parse(`${day}T00:00:00Z`) + minutes * MINUTE;
  const shows = (at: number) => {
    const p = Object.fromEntries(new Intl.DateTimeFormat("en-GB", { timeZone: timezone, hourCycle: "h23", year: "numeric", month: "2-digit", day: "2-digit", hour: "2-digit", minute: "2-digit" }).formatToParts(at).map((x) => [x.type, x.value]));
    return Date.parse(`${p.year}-${p.month}-${p.day}T${p.hour}:${p.minute}:00Z`);
  };
  const first = wanted - (shows(wanted) - wanted);
  // Asked again, for days when the clocks change.
  return new Date(first - (shows(first) - wanted));
}
export const clock = (at: Date, timezone: string) => new Intl.DateTimeFormat("en-GB", { timeZone: timezone, hourCycle: "h23", hour: "2-digit", minute: "2-digit" }).format(at);
export const dayOf = (at: Date, timezone: string) => new Intl.DateTimeFormat("en-CA", { timeZone: timezone, year: "numeric", month: "2-digit", day: "2-digit" }).format(at);

/** Opening and closing on one day, or null when closed. A shop that closes after midnight closes the next day. */
export function openingOn(day: string, r: Pick<Rules, "hours" | "daysOff" | "timezone">): [Date, Date] | null {
  const hours = r.daysOff.includes(day) ? null : r.hours?.[(new Date(`${day}T12:00:00Z`).getUTCDay() + 6) % 7];
  if (!hours) return null;
  const [from, to] = [minuteOf(hours[0]), minuteOf(hours[1])];
  return [moment(day, from, r.timezone), moment(day, to <= from ? to + 1440 : to, r.timezone)];
}

/** The opening the shop is in at this moment. After midnight it can still be yesterday's. */
export function openNow(r: Rules, now: Date) {
  const today = dayOf(now, r.timezone);
  for (const day of [today, dayOf(new Date(+moment(today, 0, r.timezone) - 60 * MINUTE), r.timezone)]) {
    const open = openingOn(day, r);
    if (open && +now >= +open[0] && +now < +open[1]) return { day, from: open[0], to: open[1] };
  }
  return null;
}
/** When whoever is still in the line is let go: at the end of the day, or two hours after a shop that closes later than that. */
export function lineEnds(r: Rules, now: Date) {
  const midnight = +moment(dayOf(plus(moment(dayOf(now, r.timezone), 0, r.timezone), 36 * 60), r.timezone), 0, r.timezone), open = openNow(r, now);
  return new Date(Math.max(midnight, open ? +plus(open.to, 120) : 0));
}

type Span = [from: number, to: number];
export interface Place { entry: Entry; begins: Date; ends: Date; serving: boolean }
/** Someone who is taking longer than planned is given a few more minutes, every time it is worked out again. */
const RUNNING_OVER = 5;

/** Bookings that nobody came for, and people nobody marked as done, do not hold up everyone else. */
const isForgotten = (e: Entry, now: Date) => e.startedAt ? +now > +plus(e.startedAt, e.minutes * 3 + 60) : Boolean(e.startsAt) && !e.arrived && +now > +plus(e.startsAt!, Math.max(e.minutes, 15));

/**
 * Works out when everyone will be seen. Whoever is being served finishes first. Bookings keep their time unless the
 * chair is still taken. People in the line fill the gaps between, in the order they joined.
 */
export function planLine(all: Entry[], chairs: number, now: Date): Place[] {
  const entries = all.filter((e) => !isForgotten(e, now));
  const lanes: Span[][] = Array.from({ length: Math.max(1, chairs) }, () => []);
  const places: Place[] = [];
  const clear = (lane: Span[], from: number, to: number) => lane.every(([a, b]) => to <= a || from >= b);
  const put = (lane: Span[], from: number, minutes: number) => { lane.push([from, from + minutes * MINUTE]); lane.sort((a, b) => a[0] - b[0]); };
  const gap = (lane: Span[], from: number, minutes: number) => { let at = from; for (const [a, b] of lane) if (b > at && a < at + minutes * MINUTE) at = b; return at; };
  const seen = (entry: Entry, from: number) => { const begins = new Date(from + entry.travelMinutes * MINUTE); places.push({ entry, begins, ends: plus(begins, entry.minutes), serving: false }); };
  const soonest = (entry: Entry, from: number, whole: number) => {
    const best = lanes.map((lane, i) => ({ lane, i, at: gap(lane, from, whole) })).sort((a, b) => a.at - b.at || Number(b.i + 1 === entry.chair) - Number(a.i + 1 === entry.chair) || a.i - b.i)[0]!;
    put(best.lane, best.at, whole);
    seen(entry, best.at);
  };

  for (const entry of entries.filter((e) => e.startedAt)) {
    const from = +entry.startedAt!, to = Math.max(from + entry.minutes * MINUTE, +now + RUNNING_OVER * MINUTE);
    const own = entry.chair ? lanes[entry.chair - 1] : undefined;
    const lane = own && clear(own, +now, to) ? own : lanes.find((l) => clear(l, +now, to)) ?? lanes[lanes.push([]) - 1]!;
    lane.push([from, to]);
    places.push({ entry, begins: entry.startedAt!, ends: new Date(to), serving: true });
  }
  const whole = (e: Entry) => e.minutes + 2 * e.travelMinutes;
  const from = (e: Entry) => Math.max(+plus(e.startsAt!, -e.travelMinutes), +now);
  const booked = entries.filter((e) => !e.startedAt && e.startsAt).sort((a, b) => +a.startsAt! - +b.startsAt!);
  const late = booked.filter((entry) => {
    const own = entry.chair ? lanes[entry.chair - 1] : undefined;
    if (!own || !clear(own, from(entry), from(entry) + whole(entry) * MINUTE)) return true;
    put(own, from(entry), whole(entry));
    seen(entry, from(entry));
    return false;
  });
  for (const entry of late) soonest(entry, from(entry), whole(entry));
  for (const entry of entries.filter((e) => !e.startedAt && !e.startsAt).sort((a, b) => +a.lineAt! - +b.lineAt!)) soonest(entry, +now, entry.minutes);
  return places.sort((a, b) => Number(b.serving) - Number(a.serving) || +a.begins - +b.begins || +(a.entry.lineAt ?? 0) - +(b.entry.lineAt ?? 0));
}

export interface FreeDay { day: string; times: { at: string; time: string }[] }
/** Every time that is free, day by day. The database has the last word when one is taken. */
export function freeTimes(r: Rules, entries: Entry[], need: { minutes: number; travelMinutes: number }, now: Date, only?: string): FreeDay[] {
  const today = dayOf(now, r.timezone);
  const taken = entries.filter((e) => e.startsAt && !e.startedAt).map((e) => ({ chair: e.chair, from: +plus(e.startsAt!, -e.travelMinutes), to: +plus(e.startsAt!, e.minutes + e.travelMinutes) }));
  // Those in the chair and in the line now also take up time today, in whichever chair is free for them.
  const live = planLine(entries.filter((e) => e.startedAt || e.lineAt || (e.startsAt && dayOf(e.startsAt, r.timezone) === today)), r.chairs, now).filter((p) => p.serving || p.entry.lineAt);
  const days = only ? [only] : Array.from({ length: r.bookDays + 1 }, (_, i) => dayIn(r.timezone, i));
  const last = dayIn(r.timezone, r.bookDays);
  const found = days.filter((d) => d >= today && d <= last).map((day) => {
    const open = openingOn(day, r);
    const times: FreeDay["times"] = [];
    if (open) for (let at = open[0]; +plus(at, need.minutes) <= +open[1]; at = plus(at, r.slotMinutes)) {
      if (+at < +now + r.noticeMinutes * MINUTE || +plus(at, -need.travelMinutes) < +now) continue;
      const from = +plus(at, -need.travelMinutes), to = +plus(at, need.minutes + need.travelMinutes);
      const clash = taken.filter((t) => t.from < to && t.to > from);
      const busy = new Set(clash.map((t) => t.chair)).size + live.filter((p) => +p.begins < to && +p.ends > from).length;
      if (busy < r.chairs) times.push({ at: at.toISOString(), time: clock(at, r.timezone) });
    }
    return { day, times };
  });
  if (only) return found;
  // A shop open past midnight has times on the next date. They are shown under the date people will read on their phone.
  let over: FreeDay["times"] = [];
  return found.map(({ day, times }) => {
    const midnight = moment(day, 1440, r.timezone).toISOString();
    const mine = [...over, ...times.filter((t) => t.at < midnight && !over.some((o) => o.at === t.at))];
    over = times.filter((t) => t.at >= midnight);
    return { day, times: mine.sort((a, b) => a.at.localeCompare(b.at)) };
  });
}

export interface LineNow { open: boolean; why: string; serving: number; waiting: number; begins: string | null; wait: number | null }
/** Whether someone can join the line now, and when they would be seen. */
export function lineNow(r: Rules, entries: Entry[], minutes: number, now: Date): LineNow {
  const here = planLine(entries, r.chairs, now).filter((p) => !p.entry.travelMinutes && (p.serving || p.entry.lineAt || +p.begins <= +plus(now, 60)));
  const count = { serving: here.filter((p) => p.serving).length, waiting: here.filter((p) => !p.serving).length };
  const no = (why: string): LineNow => ({ open: false, why, ...count, begins: null, wait: null });
  if (!r.walkIns) return no("This shop works by appointment.");
  const open = openNow(r, now);
  if (!open) {
    const today = openingOn(dayOf(now, r.timezone), r);
    return no(!today ? "Closed today." : +now < +today[0] ? `The line opens at ${clock(today[0], r.timezone)}.` : "Closed for today.");
  }
  if (r.lineShutOn === open.day) return no("The line is full for today.");
  const me: Entry = { startsAt: null, lineAt: now, minutes, travelMinutes: 0, startedAt: null, chair: null, arrived: true, mine: true };
  const mine = planLine([...entries, me], r.chairs, now).find((p) => p.entry === me)!;
  if (+mine.ends > +open.to) return no("The line is full for today.");
  return { open: true, why: "", ...count, begins: mine.begins.toISOString(), wait: Math.max(0, Math.round((+mine.begins - +now) / MINUTE)) };
}

/** Like "25 min" or "1 hr 20 min". Waiting times go to the nearest five minutes, because they are estimates. */
export const lasts = (minutes: number) => [Math.floor(minutes / 60) && `${Math.floor(minutes / 60)} hr`, minutes % 60 && `${minutes % 60} min`].filter(Boolean).join(" ") || "0 min";
export const about = (minutes: number) => (minutes < 3 ? "no wait" : `about ${lasts(Math.max(5, Math.round(minutes / 5) * 5))}`);
