"use server";
import { headers } from "next/headers";
import { after } from "next/server";
import { z } from "zod";
import { shopUrl } from "@/lib/shop-url";
import { getPerson } from "@/modules/accounts/session";
import { startPayment } from "@/modules/payments/service";
import { TAKEN } from "./checkout";
import { CheckoutProblem, orderForCustomer, placeOrder, PriceChanged, quoteOrder, visitorCode, withCode, type Quote } from "./checkout";
import { tell } from "./messages";
import { about, freeTimes, lineNow } from "./diary";
import { asPublic } from "@/db/client";
import { publicLine, readDiary } from "./schedule";
import { isJob, isTimed, styleOf, type DoneAt } from "./ways";

const wanted = z.array(z.object({ product: z.uuid(), variant: z.uuid().nullable(), quantity: z.int().min(1).max(99) })).max(100);
type Totals = Pick<Quote, "subtotalMinor" | "discountMinor" | "discountCode" | "deliveryMinor" | "totalMinor">;
const totals = ({ subtotalMinor, discountMinor, discountCode, deliveryMinor, totalMinor }: Quote): Totals => ({ subtotalMinor, discountMinor, discountCode, deliveryMinor, totalMinor });

/** What the order would cost, for the person who is signed in. */
export async function getQuote(storeId: string, lines: unknown, area: string | null, code: string, home = false): Promise<{ quote?: Totals; error?: string }> {
  const asked = z.object({ storeId: z.uuid(), lines: wanted, area: z.uuid().nullable(), code: z.string().max(40) }).safeParse({ storeId, lines, area, code });
  if (!asked.success) return { error: "Something in your cart could not be read. Empty it and start again." };
  const person = await getPerson();
  if (!person) return { error: "You have been signed out. Refresh this page and sign in to place your order." };
  try {
    return { quote: totals(await withCode(person.id, code, () => quoteOrder(storeId, asked.data.lines, area, code, home === true))) };
  } catch (error) {
    if (error instanceof CheckoutProblem) return { error: error.message };
    throw error;
  }
}

export interface Times { days: { day: string; name: string; times: { at: string; time: string }[] }[]; line: { open: boolean; why: string; ahead: number; about: string } | null; minutes: number }
/** How long today's line is at an open shop, for its own pages. */
export async function getLine(storeId: string, minutes: number): Promise<{ open: boolean; why: string; ahead: number; about: string } | null> {
  if (!z.uuid().safeParse(storeId).success || !Number.isInteger(minutes) || minutes < 5 || minutes > 720) return null;
  const line = await publicLine(storeId, minutes);
  return line && { open: line.open, why: line.why, ahead: line.waiting + line.serving, about: line.wait === null ? "" : about(line.wait) };
}

/** The free times for what is in a cart, and how long today's line is. Only what a visitor may know. */
export async function getTimes(storeId: string, lines: unknown, place: DoneAt): Promise<Times | { error: string }> {
  const asked = z.object({ storeId: z.uuid(), lines: wanted, place: z.enum(["shop", "customer", "online"]) }).safeParse({ storeId, lines, place });
  if (!asked.success) return { error: "Something in your cart could not be read. Empty it and start again." };
  try {
    const quote = await quoteOrder(storeId, asked.data.lines, null, "");
    const { style } = styleOf(quote.lines);
    const minutes = quote.lines.reduce((sum, l) => sum + (l.minutes ?? 0) * l.quantity, 0);
    if (!isTimed(style) || !minutes) return { error: "This has no set times." };
    return await asPublic(async (tx) => {
      const diary = await readDiary(tx, storeId);
      if (!diary) return { error: "This shop is closed at the moment." };
      const now = new Date();
      const name = new Intl.DateTimeFormat("en-GB", { weekday: "short", day: "numeric", month: "short", timeZone: "UTC" });
      const days = freeTimes(diary.rules, diary.entries, { minutes, travelMinutes: place === "customer" ? diary.rules.visitTravelMinutes : 0 }, now);
      const line = style === "visit" && place === "shop" && diary.rules.walkIns ? lineNow(diary.rules, diary.entries, minutes, now) : null;
      return { minutes, days: days.map((d, i) => ({ ...d, name: i === 0 ? "Today" : i === 1 ? "Tomorrow" : name.format(new Date(`${d.day}T12:00:00Z`)) })), line: line && { open: line.open, why: line.why, ahead: line.waiting + line.serving, about: line.wait === null ? "" : about(line.wait) } };
    });
  } catch (error) {
    if (error instanceof CheckoutProblem) return { error: error.message };
    throw error;
  }
}

const order = z
  .object({
    attempt: z.uuid(), lines: wanted, method: z.enum(["paystack", "transfer", "delivery"]), expectedMinor: z.int().min(0),
    place: z.union([z.enum(["pickup", "rider", "shop", "customer", "online"]), z.uuid("Choose how you want to get your order.")]),
    name: z.string().trim().min(2, "Enter your name.").max(80, "Use 80 characters or fewer."),
    phone: z.string().trim().regex(/^\+?[\d\s()-]{7,20}$/, "Enter a phone number, like 0803 123 4567.").refine((v) => v.replace(/\D/g, "").length >= 7, "Enter a phone number, like 0803 123 4567."),
    email: z.union([z.literal(""), z.string().trim().toLowerCase().max(200).pipe(z.email("Enter an email address, like name@example.com."))]),
    address: z.string().trim().max(300, "Use 300 characters or fewer."),
    note: z.string().trim().max(500, "Use 500 characters or fewer."),
    code: z.string().max(40),
    day: z.union([z.literal(""), z.iso.date("Choose a day.")]).default(""),
    time: z.union([z.literal(""), z.string().regex(/^([01]\d|2[0-3]):[0-5]\d$/, "Choose a time.")]).default(""),
    startsAt: z.union([z.literal("").transform(() => null), z.iso.datetime()]).nullable().default(null),
    joinLine: z.boolean().default(false),
    coming: z.union([z.literal("").transform(() => null), z.coerce.number().int().min(0).max(240)]).nullable().default(null),
    answers: z.array(z.string().trim().max(1000, "Use 1,000 characters or fewer for each answer.")).max(6).default([]),
  })
  .superRefine((v, ctx) => {
    if (!["pickup", "rider", "shop", "online"].includes(v.place) && v.address.length < 5) ctx.addIssue({ code: "custom", path: ["address"], message: v.place === "customer" ? "Enter the address to come to." : "Enter the address to deliver to." });
    if (v.method === "paystack" && !v.email) ctx.addIssue({ code: "custom", path: ["email"], message: "Online payment needs an email for the receipt." });
  });
export interface Placed { go?: string; error?: string; fields?: Record<string, string>; quote?: Totals; again?: boolean; /** The chosen time has gone. */ taken?: boolean }

/** Places an order for the person who is signed in. Only the app address has sign-in, so only its pages can use this. */
export async function sendOrder(storeId: string, input: unknown): Promise<Placed> {
  const parsed = order.safeParse(input);
  if (!z.uuid().safeParse(storeId).success) return { error: "This shop is closed at the moment." };
  if (!parsed.success) return { fields: Object.fromEntries(parsed.error.issues.map((i) => [String(i.path[0]), i.message])) };
  const person = await getPerson();
  if (!person) return { error: "You have been signed out. Refresh this page and sign in to place your order." };
  const { place, lines, day, time, coming, ...o } = parsed.data;
  const fetched = place === "pickup" || place === "rider";
  const doneAt = place === "shop" || place === "customer" || place === "online" ? place : null;
  const from = await headers();
  const address = from.get("x-real-ip") ?? from.get("x-forwarded-for")?.split(",")[0]?.trim();
  try {
    const placed = await withCode(person.id, o.code, () => placeOrder({ ...o, storeId, buyerId: person.id, wanted: lines, pickup: fetched, ownRider: place === "rider", area: fetched || doneAt ? null : place, doneAt, bookedFor: day || null, bookedTime: time, comingMinutes: coming, visitor: address ? visitorCode(address) : null }));
    if (placed.reference)
      try {
        return { go: await startPayment(storeId, placed.key) };
      } catch (error) {
        // That order is closed again, so the next try is a new one.
        if (error instanceof CheckoutProblem) return { error: error.message, again: true };
        throw error;
      }
    if (!placed.again) after(() => tell(storeId, placed.key, "placed"));
    const { shop: { slug }, order: made } = (await orderForCustomer(storeId, placed.key))!;
    // The mark at the end tells the shop's own page to empty the bag there. A package never was in it.
    return { go: `${shopUrl(slug, `/order/${placed.key}`)}${isJob(made.style) ? "" : "#placed"}` };
  } catch (error) {
    if (error instanceof PriceChanged) return { error: error.message, quote: totals(error.quote) };
    if (error instanceof CheckoutProblem) return { error: error.message, taken: error.message === TAKEN };
    throw error;
  }
}

