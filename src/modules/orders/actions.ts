"use server";
import { headers } from "next/headers";
import { revalidatePath } from "next/cache";
import { after } from "next/server";
import { z } from "zod";
import { startPayment } from "@/modules/payments/service";
import { cancelByCustomer, CheckoutProblem, claimTransfer, placeOrder, PriceChanged, quoteOrder, shopOfOrder, visitorCode, type Quote } from "./checkout";
import { tell } from "./messages";

const wanted = z.array(z.object({ product: z.uuid(), variant: z.uuid().nullable(), quantity: z.int().min(1).max(99) })).max(100);
const key = z.string().regex(/^[\w-]{32}$/);
type Totals = Pick<Quote, "subtotalMinor" | "discountMinor" | "discountCode" | "deliveryMinor" | "totalMinor">;
const totals = ({ subtotalMinor, discountMinor, discountCode, deliveryMinor, totalMinor }: Quote): Totals => ({ subtotalMinor, discountMinor, discountCode, deliveryMinor, totalMinor });

export async function getQuote(storeId: string, lines: unknown, area: string | null, code: string): Promise<{ quote?: Totals; error?: string }> {
  const asked = z.object({ storeId: z.uuid(), lines: wanted, area: z.uuid().nullable(), code: z.string().max(40) }).safeParse({ storeId, lines, area, code });
  if (!asked.success) return { error: "Something in your bag could not be read. Empty it and start again." };
  try {
    return { quote: totals(await quoteOrder(storeId, asked.data.lines, area, code)) };
  } catch (error) {
    if (error instanceof CheckoutProblem) return { error: error.message };
    throw error;
  }
}

const order = z
  .object({
    attempt: z.uuid(), lines: wanted, method: z.enum(["paystack", "transfer", "delivery"]), expectedMinor: z.int().min(0),
    place: z.union([z.literal("pickup"), z.uuid("Choose how you want to get your order.")]),
    name: z.string().trim().min(2, "Enter your name.").max(80, "Use 80 characters or fewer."),
    phone: z.string().trim().regex(/^\+?[\d\s()-]{7,20}$/, "Enter a phone number, like 0803 123 4567.").refine((v) => v.replace(/\D/g, "").length >= 7, "Enter a phone number, like 0803 123 4567."),
    email: z.union([z.literal(""), z.string().trim().toLowerCase().max(200).pipe(z.email("Enter an email address, like name@example.com."))]),
    address: z.string().trim().max(300, "Use 300 characters or fewer."),
    note: z.string().trim().max(500, "Use 500 characters or fewer."),
    code: z.string().max(40),
  })
  .superRefine((v, ctx) => {
    if (v.place !== "pickup" && v.address.length < 5) ctx.addIssue({ code: "custom", path: ["address"], message: "Enter the address to deliver to." });
    if (v.method === "paystack" && !v.email) ctx.addIssue({ code: "custom", path: ["email"], message: "Online payment needs an email for the receipt." });
  });
export interface Placed { go?: string; error?: string; fields?: Record<string, string>; quote?: Totals; again?: boolean }

export async function sendOrder(storeId: string, input: unknown): Promise<Placed> {
  const parsed = order.safeParse(input);
  if (!z.uuid().safeParse(storeId).success) return { error: "This shop is closed at the moment." };
  if (!parsed.success) return { fields: Object.fromEntries(parsed.error.issues.map((i) => [String(i.path[0]), i.message])) };
  const { place, lines, ...o } = parsed.data;
  const from = await headers();
  const address = from.get("x-real-ip") ?? from.get("x-forwarded-for")?.split(",")[0]?.trim();
  try {
    const placed = await placeOrder({ ...o, storeId, wanted: lines, pickup: place === "pickup", area: place === "pickup" ? null : place, visitor: address ? visitorCode(address) : null });
    if (placed.reference)
      try {
        return { go: await startPayment(storeId, placed.key) };
      } catch (error) {
        // That order is closed again, so the next try is a new one.
        if (error instanceof CheckoutProblem) return { error: error.message, again: true };
        throw error;
      }
    if (!placed.again) after(() => tell(storeId, placed.key, "placed"));
    return { go: `/order/${placed.key}` };
  } catch (error) {
    if (error instanceof PriceChanged) return { error: error.message, quote: totals(error.quote) };
    if (error instanceof CheckoutProblem) return { error: error.message };
    throw error;
  }
}

/** The key in the customer's link is their permission for these three, and only for that one order. */
const shopFor = async (value: string) => (key.safeParse(value).success ? shopOfOrder(value) : null);

export async function payNow(value: string): Promise<{ go?: string; error?: string }> {
  const storeId = await shopFor(value);
  if (!storeId) return { error: "That order could not be found." };
  try {
    return { go: await startPayment(storeId, value) };
  } catch (error) {
    if (!(error instanceof CheckoutProblem)) throw error;
    revalidatePath("/", "layout");
    return { error: error.message };
  }
}
export async function sentMoney(value: string) {
  const storeId = await shopFor(value);
  if (storeId) await claimTransfer(storeId, value);
  revalidatePath("/", "layout");
}
export async function changeMind(value: string) {
  const storeId = await shopFor(value);
  if (storeId && (await cancelByCustomer(storeId, value))) after(() => tell(storeId, value, "cancelled"));
  revalidatePath("/", "layout");
}
