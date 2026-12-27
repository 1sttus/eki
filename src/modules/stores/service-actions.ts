"use server";
import { and, eq, isNull, sql } from "drizzle-orm";
import { revalidatePath } from "next/cache";
import { after } from "next/server";
import { z } from "zod";
import { asStore } from "@/db/client";
import { daysOff, orders, storeSettings } from "@/db/schema";
import { parseMoney } from "@/lib/money";
import { FileProblem, readFile } from "@/modules/orders/files";
import { deliver, holdFile, sendWords, type Side } from "@/modules/orders/jobs";
import { getTimes } from "@/modules/orders/buy-actions";
import * as manage from "@/modules/orders/manage";
import { tell } from "@/modules/orders/messages";
import { openNow } from "@/modules/orders/diary";
import { readDiary } from "@/modules/orders/schedule";
import { dayIn, type DoneAt } from "@/modules/orders/ways";
import { attempt, fieldErrors, values, type FormState } from "./form-state";
import type { Permission } from "./permissions";
import * as service from "./service";

const refresh = () => revalidatePath("/", "layout");
const enter = async (storeId: string, permission: Permission) => {
  const { person, role } = await service.requireStore(storeId, permission);
  return { storeId, personId: person.id, role };
};
const done = async (form: FormData, work: () => Promise<FormState | void>, ok = "Saved") => {
  const state = await attempt(form, work);
  refresh();
  return state.error || state.fields ? state : { ok, ...state };
};

const walkIn = z.object({
  what: z.string().regex(/^[0-9a-f-]{36}(\.[0-9a-f-]{36})?$/, "Choose the service."),
  name: z.string().trim().min(1, "Enter a name to call them by.").max(80),
  phone: z.union([z.literal(""), z.string().trim().regex(/^\+?[\d\s()-]{7,20}$/, "Enter a phone number, like 0803 123 4567, or leave it empty.")]),
});
export async function addWalkIn(storeId: string, _: FormState, form: FormData): Promise<FormState> {
  const who = await enter(storeId, "orders.edit");
  const read = walkIn.safeParse(values(form));
  if (!read.success) return { fields: fieldErrors(read.error), values: values(form) };
  const [product, variant] = read.data.what.split(".");
  return done(form, async () => { await manage.addWalkIn(who, { product: product!, variant: variant ?? null, name: read.data.name, phone: read.data.phone }); }, `${read.data.name} is in the line.`);
}

/** Someone who booked, or was in the line, never came. It frees their place. */
export async function notHere(storeId: string, orderId: string) {
  const who = await enter(storeId, "orders.edit");
  try {
    const { key } = await manage.stopOrder(who, orderId, "You did not come at your time. You are welcome to book again.", false);
    after(() => tell(storeId, key, "cancelled"));
  } catch (error) {
    // They were served or cancelled a moment ago. The page shows which.
    if (!(error instanceof service.StoreProblem)) throw error;
  }
  refresh();
}

/** The shop's own free times, which it can see even while it is closed to visitors. */
export async function shopTimes(storeId: string, lines: unknown, place: DoneAt) {
  await enter(storeId, "orders.edit");
  return getTimes(storeId, lines, place);
}

/** Closes the line for the rest of today, or opens it again. Appointments stay. */
export async function setLine(storeId: string, open: boolean) {
  const who = await enter(storeId, "orders.edit");
  await asStore(storeId, async (tx) => {
    const { rules } = (await readDiary(tx, storeId, "", true))!;
    await tx.update(storeSettings).set({ lineShutOn: open ? null : (openNow(rules, new Date())?.day ?? dayIn(rules.timezone)) }).where(eq(storeSettings.storeId, storeId));
    await service.record(tx, storeId, who.personId, open ? "line.opened" : "line.closed");
  });
  refresh();
}

export async function rebook(storeId: string, orderId: string, startsAt: string): Promise<{ error?: string }> {
  const who = await enter(storeId, "orders.edit");
  if (!z.iso.datetime().safeParse(startsAt).success) return { error: "Choose a time." };
  try {
    const key = await manage.moveTime(who, orderId, startsAt);
    after(() => tell(storeId, key, "moved"));
  } catch (error) {
    if (!(error instanceof service.StoreProblem)) throw error;
    return { error: error.message };
  }
  refresh();
  return {};
}

const settings = z.object({
  chairs: z.coerce.number({ error: "Enter a number from 1 to 20." }).int().min(1, "Enter a number from 1 to 20.").max(20, "Enter a number from 1 to 20."),
  slotMinutes: z.enum(["15", "30", "60"]).transform(Number),
  noticeMinutes: z.enum(["0", "30", "60", "120", "240", "1440", "2880"]).transform(Number),
  bookDays: z.enum(["7", "14", "30", "60", "90"]).transform(Number),
  visitTravelMinutes: z.enum(["0", "15", "30", "45", "60", "90", "120"]).transform(Number),
  visitPlaces: z.string().trim().max(200, "Use 200 characters or fewer."),
  visitFee: z.string().trim().max(20),
});
export async function saveDiary(storeId: string, _: FormState, form: FormData): Promise<FormState> {
  const who = await enter(storeId, "store.edit");
  const read = settings.safeParse(values(form));
  if (!read.success) return { fields: fieldErrors(read.error), values: values(form) };
  const { visitFee, ...rest } = read.data;
  return done(form, () => asStore(storeId, async (tx) => {
    const { country } = await service.readStore(tx);
    const visitFeeMinor = visitFee ? parseMoney(visitFee, country.currencyDecimals) : null;
    if (visitFee && visitFeeMinor === null) return { fields: { visitFee: "Enter an amount in numbers, like 3000, or leave it empty." }, values: values(form) };
    await tx.update(storeSettings).set({ ...rest, visitFeeMinor, instant: form.get("instant") === "on", walkIns: form.get("walkIns") === "on", diarySavedAt: sql`now()` as never, updatedAt: sql`now()` as never }).where(eq(storeSettings.storeId, storeId));
    await service.record(tx, storeId, who.personId, "settings.updated", { what: "bookings" });
  }));
}
export async function addDayOff(storeId: string, _: FormState, form: FormData): Promise<FormState> {
  const who = await enter(storeId, "store.edit");
  const day = z.iso.date().safeParse(form.get("day"));
  if (!day.success) return { fields: { day: "Choose a day." }, values: values(form) };
  return done(form, () => asStore(storeId, async (tx) => {
    const { country } = await service.readStore(tx);
    if (day.data < dayIn(country.timezone) || day.data > dayIn(country.timezone, 365)) return { fields: { day: "Choose a day from today, up to a year ahead." }, values: values(form) };
    await tx.insert(daysOff).values({ storeId, day: day.data }).onConflictDoNothing();
    await service.record(tx, storeId, who.personId, "settings.updated", { what: "days off" });
    const [n] = await tx.select({ n: sql<number>`count(*)::int` }).from(orders).where(and(eq(orders.bookedFor, day.data), isNull(orders.finishedAt), sql`${orders.status} in ('new', 'accepted')`, sql`${orders.startsAt} is not null`));
    if (n!.n) return { ok: `Nobody new can book that day. You already have ${n!.n === 1 ? "one booking" : `${n!.n} bookings`} on it, so move or cancel ${n!.n === 1 ? "it" : "them"}.` };
  }), "Nobody can book that day now.");
}
export async function removeDayOff(storeId: string, day: string) {
  await enter(storeId, "store.edit");
  await asStore(storeId, (tx) => tx.delete(daysOff).where(and(eq(daysOff.storeId, storeId), eq(daysOff.day, day))));
  refresh();
}

// Jobs

const words = z.object({ body: z.string().trim().max(2000, "Use 2,000 characters or fewer."), link: z.union([z.literal(""), z.url({ protocol: /^https$/, error: "Links start with https://" }).max(500)]), files: z.array(z.uuid()).max(40) });
async function step(storeId: string, orderId: string, work: (side: Extract<Side, { by: "shop" }>) => Promise<unknown>, show = true): Promise<{ error?: string }> {
  const who = await enter(storeId, "orders.edit");
  if (!z.uuid().safeParse(orderId).success) return { error: "That order could not be found." };
  try {
    await work({ by: "shop", storeId, orderId, personId: who.personId });
  } catch (error) {
    if (!(error instanceof service.StoreProblem) && !(error instanceof FileProblem)) throw error;
    return { error: error.message };
  }
  if (show) refresh();
  return {};
}
const read = (input: unknown) => { const w = words.safeParse(input); if (!w.success) throw new service.StoreProblem(w.error.issues[0]!.message); return w.data; };
export const writeToCustomer = async (storeId: string, orderId: string, input: unknown) => step(storeId, orderId, async (s) => { const key = await sendWords(s, read(input)); after(() => tell(storeId, key, "wrote")); });
export const deliverWork = async (storeId: string, orderId: string, input: unknown) => step(storeId, orderId, async (s) => { const key = await deliver(s, read(input)); after(() => tell(storeId, key, "sent")); });
export async function attachWork(storeId: string, orderId: string, form: FormData): Promise<{ id?: string; error?: string }> {
  let id = "";
  const file = form.get("file");
  if (!(file instanceof File)) return { error: "Choose a file first." };
  const state = await step(storeId, orderId, async (s) => { id = await holdFile(s, await readFile(file)); }, false);
  return state.error ? state : { id };
}
