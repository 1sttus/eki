"use server";
import { headers } from "next/headers";
import { after } from "next/server";
import { z } from "zod";
import { shopUrl } from "@/lib/shop-url";
import { getPerson } from "@/modules/accounts/session";
import { startPayment } from "@/modules/payments/service";
import { CheckoutProblem, orderForCustomer, placeOrder, PriceChanged, quoteOrder, visitorCode, withCode, type Quote } from "./checkout";
import { tell } from "./messages";

const wanted = z.array(z.object({ product: z.uuid(), variant: z.uuid().nullable(), quantity: z.int().min(1).max(99) })).max(100);
type Totals = Pick<Quote, "subtotalMinor" | "discountMinor" | "discountCode" | "deliveryMinor" | "totalMinor">;
const totals = ({ subtotalMinor, discountMinor, discountCode, deliveryMinor, totalMinor }: Quote): Totals => ({ subtotalMinor, discountMinor, discountCode, deliveryMinor, totalMinor });

/** What the order would cost, for the person who is signed in. */
export async function getQuote(storeId: string, lines: unknown, area: string | null, code: string): Promise<{ quote?: Totals; error?: string }> {
  const asked = z.object({ storeId: z.uuid(), lines: wanted, area: z.uuid().nullable(), code: z.string().max(40) }).safeParse({ storeId, lines, area, code });
  if (!asked.success) return { error: "Something in your cart could not be read. Empty it and start again." };
  const person = await getPerson();
  if (!person) return { error: "You have been signed out. Refresh this page and sign in to place your order." };
  try {
    return { quote: totals(await withCode(person.id, code, () => quoteOrder(storeId, asked.data.lines, area, code))) };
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
  })
  .superRefine((v, ctx) => {
    if (!["pickup", "rider", "shop", "online"].includes(v.place) && v.address.length < 5) ctx.addIssue({ code: "custom", path: ["address"], message: v.place === "customer" ? "Enter the address to come to." : "Enter the address to deliver to." });
    if (v.method === "paystack" && !v.email) ctx.addIssue({ code: "custom", path: ["email"], message: "Online payment needs an email for the receipt." });
  });
export interface Placed { go?: string; error?: string; fields?: Record<string, string>; quote?: Totals; again?: boolean }

/** Places an order for the person who is signed in. Only the app address has sign-in, so only its pages can use this. */
export async function sendOrder(storeId: string, input: unknown): Promise<Placed> {
  const parsed = order.safeParse(input);
  if (!z.uuid().safeParse(storeId).success) return { error: "This shop is closed at the moment." };
  if (!parsed.success) return { fields: Object.fromEntries(parsed.error.issues.map((i) => [String(i.path[0]), i.message])) };
  const person = await getPerson();
  if (!person) return { error: "You have been signed out. Refresh this page and sign in to place your order." };
  const { place, lines, day, time, ...o } = parsed.data;
  const fetched = place === "pickup" || place === "rider";
  const doneAt = place === "shop" || place === "customer" || place === "online" ? place : null;
  const from = await headers();
  const address = from.get("x-real-ip") ?? from.get("x-forwarded-for")?.split(",")[0]?.trim();
  try {
    const placed = await withCode(person.id, o.code, () => placeOrder({ ...o, storeId, buyerId: person.id, wanted: lines, pickup: fetched, ownRider: place === "rider", area: fetched || doneAt ? null : place, doneAt, bookedFor: day || null, bookedTime: time, visitor: address ? visitorCode(address) : null }));
    if (placed.reference)
      try {
        return { go: await startPayment(storeId, placed.key) };
      } catch (error) {
        // That order is closed again, so the next try is a new one.
        if (error instanceof CheckoutProblem) return { error: error.message, again: true };
        throw error;
      }
    if (!placed.again) after(() => tell(storeId, placed.key, "placed"));
    const slug = (await orderForCustomer(storeId, placed.key))!.shop.slug;
    // The mark at the end tells the shop's own page to empty the bag there.
    return { go: `${shopUrl(slug, `/order/${placed.key}`)}#placed` };
  } catch (error) {
    if (error instanceof PriceChanged) return { error: error.message, quote: totals(error.quote) };
    if (error instanceof CheckoutProblem) return { error: error.message };
    throw error;
  }
}

