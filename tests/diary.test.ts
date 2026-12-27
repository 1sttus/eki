// The sums behind appointments and the line. No database.
import { describe, expect, test } from "vitest";
import { about, freeTimes, lineEnds, lineNow, moment, openingOn, planLine, type Entry, type Rules } from "@/modules/orders/diary";
import { styleOf } from "@/modules/orders/ways";
import { nextStep, stepName } from "@/modules/orders/workflow";

const week = [...Array.from({ length: 6 }, () => ["09:00", "18:00"] as [string, string]), null];
const rules = (o: Partial<Rules> = {}): Rules => ({ timezone: "Africa/Lagos", hours: week, daysOff: [], chairs: 1, slotMinutes: 30, noticeMinutes: 0, bookDays: 7, walkIns: true, lineShutOn: null, visitTravelMinutes: 30, ...o });
/** Lagos is an hour ahead of UTC all year. 2 June 2025 was a Monday. */
const at = (time: string, day = "2025-06-02") => new Date(`${day}T${time}:00+01:00`);
const entry = (o: Partial<Entry>): Entry => ({ startsAt: null, lineAt: null, minutes: 30, travelMinutes: 0, startedAt: null, chair: null, ...o });
const time = (d: Date) => d.toISOString().slice(11, 16);

describe("the line", () => {
  const now = at("10:00");
  const begins = (entries: Entry[], chairs = 1) => planLine(entries, chairs, now).map((p) => time(p.begins));
  test("an empty shop sees someone at once", () => expect(lineNow(rules(), [], 30, now)).toMatchObject({ open: true, wait: 0, waiting: 0, serving: 0 }));
  test("people wait for whoever is ahead of them", () =>
    expect(lineNow(rules(), [entry({ startedAt: at("09:50") }), entry({ lineAt: at("09:55") })], 30, now)).toMatchObject({ wait: 50, serving: 1, waiting: 1 }));
  test("two chairs halve the wait", () =>
    expect(lineNow(rules({ chairs: 2 }), [entry({ startedAt: at("09:50"), chair: 1 }), entry({ lineAt: at("09:55") })], 30, now).wait).toBe(20));
  test("someone who takes longer than planned moves everyone back", () =>
    expect(lineNow(rules(), [entry({ startedAt: at("09:00") })], 30, now).wait).toBe(5));
  test("a booking keeps its time, and a short visit fits before it", () => {
    const booked = entry({ startsAt: at("10:30"), chair: 1 });
    expect(lineNow(rules(), [booked], 30, now).wait).toBe(0);
    expect(lineNow(rules(), [booked], 45, now).wait).toBe(60);
  });
  test("people are seen in the order they joined", () => expect(begins([entry({ lineAt: at("09:58") }), entry({ lineAt: at("09:50"), minutes: 60 })])).toEqual(["09:00", "10:00"]));
  test("a late booking is seen as soon as the chair is free", () => expect(begins([entry({ startedAt: at("09:50"), minutes: 60, chair: 1 }), entry({ startsAt: at("10:15"), chair: 1 })])).toEqual(["08:50", "09:50"]));
  test.each([
    ["before opening", at("08:00"), {}, /opens at 09:00/], ["after closing", at("18:30"), {}, /Closed for today/], ["on a closed day", at("10:00", "2025-06-01"), {}, /Closed today/],
    ["too late to finish", at("17:45"), {}, /full for today/], ["when the shop closed it", now, { lineShutOn: "2025-06-02" }, /full for today/], ["when there is none", now, { walkIns: false }, /by appointment/],
  ])("nobody joins %s", (_, when, o, why) => { const line = lineNow(rules(o), [], 30, when); expect(line.open).toBe(false); expect(line.why).toMatch(why); });
  test("a booking nobody came for stops holding the chair, unless they are waiting", () => {
    const missed = entry({ startsAt: at("09:00"), chair: 1 });
    expect(lineNow(rules(), [missed], 30, now).wait).toBe(0);
    expect(lineNow(rules(), [{ ...missed, arrived: true }], 30, now).wait).toBe(30);
  });
  test("goes on after midnight in a shop that is still open", () => {
    const late = rules({ hours: week.map(() => ["18:00", "03:00"] as [string, string]) });
    expect(lineNow(late, [], 30, at("01:00")).open).toBe(true);
    expect(lineEnds(late, at("01:00")).getTime()).toBe(+at("00:00", "2025-06-03"));
    expect(lineEnds(late, at("23:00")).getTime()).toBe(+at("05:00", "2025-06-03"));
    expect(lineNow(late, [], 30, at("04:00")).open).toBe(false);
  });
  test("waits are said roughly", () => expect([0, 4, 23, 78].map(about)).toEqual(["no wait", "about 5 min", "about 25 min", "about 1 hr 20 min"]));
});

describe("free times", () => {
  const on = (r: Rules, entries: Entry[], minutes = 60, travelMinutes = 0, day = "2025-06-03") => freeTimes(r, entries, { minutes, travelMinutes }, at("10:00"), day)[0]?.times.map((t) => t.time) ?? [];
  // The days on offer are counted from the real today, so one day is asked for against a long horizon.
  const far = (o: Partial<Rules> = {}) => rules({ bookDays: 90, ...o });
  test("run from opening to the last one that finishes by closing", () => { const t = on(far(), []); expect([t[0], t.at(-1), t.length]).toEqual(["09:00", "17:00", 17]); });
  test("leave out what overlaps a booking", () => expect(on(far(), [entry({ startsAt: at("12:00", "2025-06-03"), minutes: 60, chair: 1 })]).filter((t) => t > "10:30" && t < "13:30")).toEqual(["11:00", "13:00"]));
  test("stay open while another chair is free", () => expect(on(far({ chairs: 2 }), [entry({ startsAt: at("12:00", "2025-06-03"), minutes: 60, chair: 1 })])).toContain("12:00"));
  test("count the shop's way there and back", () => expect(on(far(), [entry({ startsAt: at("12:00", "2025-06-03"), minutes: 60, travelMinutes: 30, chair: 1 })], 60, 30).filter((t) => t > "09:30" && t < "14:30")).toEqual(["10:00", "14:00"]));
  test("none on a day off or a closed day", () => { expect(on(far({ daysOff: ["2025-06-03"] }), [])).toEqual([]); expect(on(far(), [], 60, 0, "2025-06-08")).toEqual([]); });
  test("give the notice the shop asks for", () => expect(on(far({ noticeMinutes: 120 }), [], 30, 0, "2025-06-02")[0]).toBe("12:00"));
});

describe("clocks", () => {
  test("a time after midnight is listed under the date it really is", () => {
    const late = rules({ hours: Array(7).fill(["18:00", "02:00"]) as Rules["hours"] });
    const days = freeTimes(late, [], { minutes: 30, travelMinutes: 0 }, new Date());
    for (const d of days) for (const t of d.times) expect(new Intl.DateTimeFormat("en-CA", { timeZone: late.timezone }).format(new Date(t.at))).toBe(d.day);
    expect(days[2]!.times.map((t) => t.time).slice(0, 4)).toEqual(["00:00", "00:30", "01:00", "01:30"]);
    expect(days[2]!.times[4]!.time).toBe("18:00");
  });
  test("a shop open past midnight closes the next day", () => {
    const [open, shut] = openingOn("2025-06-02", { timezone: "Africa/Lagos", daysOff: [], hours: week.map(() => ["18:00", "02:00"] as [string, string]) })!;
    expect((+shut - +open) / 3_600_000).toBe(8);
  });
  test("times stay right when a country changes its clocks", () => { expect(time(moment("2025-03-29", 600, "Europe/London"))).toBe("10:00"); expect(time(moment("2025-03-30", 600, "Europe/London"))).toBe("09:00"); });
});

describe("what goes together", () => {
  const visit = { style: "visit" as const, serviceAt: "shop" as const, quantity: 1 }, goods = { style: null, serviceAt: null, quantity: 1 }, logo = { style: "project" as const, serviceAt: "online" as const, quantity: 1 };
  test("appointments together, never with goods; a package alone", () => {
    expect(styleOf([visit, visit])).toEqual({ style: "visit" });
    expect(styleOf([visit, goods]).problem).toMatch(/two orders/);
    expect(styleOf([logo])).toEqual({ style: "project" });
    expect(styleOf([logo, goods]).problem).toMatch(/on its own/);
    expect(styleOf([{ ...logo, quantity: 2 }]).problem).toMatch(/on its own/);
    expect(styleOf([goods])).toEqual({ style: null });
  });
  test("each kind has its own steps", () => {
    const walk = (style: "visit" | "project" | "shoot") => { const seen: string[] = []; let status = "new" as Parameters<typeof nextStep>[0]["status"] | null; while (status) { seen.push(status); status = nextStep({ status, style, pickup: false, doneAt: "shop" }); } return seen; };
    expect(walk("visit")).toEqual(["new", "accepted", "preparing", "completed"]);
    // Delivering needs the finished files, so it is not a plain step.
    expect(walk("project")).toEqual(["new", "accepted"]);
    expect(walk("shoot")).toEqual(["new", "accepted", "preparing"]);
    expect(stepName("preparing", { pickup: true, method: "delivery", payment: "unpaid", doneAt: "shop", style: "visit" })).toBe("Start now");
  });
});
