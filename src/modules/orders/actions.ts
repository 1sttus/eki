"use server";
import { revalidatePath } from "next/cache";
import { after } from "next/server";
import { z } from "zod";
import { startPayment } from "@/modules/payments/service";
import { cancelByCustomer, CheckoutProblem, claimTransfer, nameRider, shopOfOrder } from "./checkout";
import { tell } from "./messages";

const key = z.string().regex(/^[\w-]{32}$/);
/** The key in the customer's link is their permission for all of these, and only for that one order. */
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
export async function sendRider(value: string, name: string, phone: string): Promise<{ error?: string }> {
  const rider = z.object({ name: z.string().trim().min(2).max(80), phone: z.string().trim().regex(/^\+?[\d\s()-]{7,20}$/) }).safeParse({ name, phone });
  if (!rider.success) return { error: "Enter the rider's name and phone number." };
  const storeId = await shopFor(value);
  if (!storeId || !(await nameRider(storeId, value, rider.data.name, rider.data.phone))) return { error: "This order can no longer be changed. Message the shop." };
  revalidatePath("/", "layout");
  return {};
}
