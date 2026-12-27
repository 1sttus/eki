"use server";
import { revalidatePath } from "next/cache";
import { after } from "next/server";
import { z } from "zod";
import { startPayment } from "@/modules/payments/service";
import { arrive, askRefund, cancelByCustomer, CheckoutProblem, claimTransfer, moveByCustomer, nameRider, shopOfOrder } from "./checkout";
import { FileProblem, readFile } from "./files";
import { acceptWork, askChange, holdFile, pickPicture, sendWords, type Side } from "./jobs";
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
export async function requestRefund(value: string, why: string): Promise<{ error?: string }> {
  const reason = z.string().trim().min(5).max(500).safeParse(why);
  if (!reason.success) return { error: "Tell the shop why, in 5 to 500 characters." };
  const storeId = await shopFor(value);
  if (!storeId || !(await askRefund(storeId, value, reason.data))) return { error: "You cannot ask for a refund here. Refresh the page, or message the shop." };
  after(() => tell(storeId, value, "refund_asked"));
  revalidatePath("/", "layout");
  return {};
}

/** Runs one of the customer's steps and says in words what is wrong. */
async function step(value: string, work: (side: Extract<Side, { by: "customer" }>) => Promise<unknown>, show = true): Promise<{ error?: string }> {
  const storeId = await shopFor(value);
  if (!storeId) return { error: "That order could not be found." };
  try {
    await work({ by: "customer", storeId, key: value });
  } catch (error) {
    if (!(error instanceof CheckoutProblem) && !(error instanceof FileProblem)) throw error;
    return { error: error.message };
  }
  if (show) revalidatePath("/", "layout");
  return {};
}
export const iAmHere = async (value: string) => step(value, (s) => arrive(s.storeId, s.key));
export const moveBooking = async (value: string, startsAt: string) => step(value, async (s) => { if (!z.iso.datetime().safeParse(startsAt).success) throw new CheckoutProblem("Choose a time."); await moveByCustomer(s.storeId, s.key, startsAt); });

const words = z.object({ body: z.string().trim().max(2000, "Use 2,000 characters or fewer."), link: z.union([z.literal(""), z.url({ protocol: /^https$/, error: "Links start with https://" }).max(500)]), files: z.array(z.uuid()).max(40) });
const read = (input: unknown) => { const w = words.safeParse(input); if (!w.success) throw new CheckoutProblem(w.error.issues[0]!.message); return w.data; };
export const writeToShop = async (value: string, input: unknown) => step(value, (s) => sendWords(s, read(input)));
export const changeWork = async (value: string, input: unknown) => step(value, (s) => askChange(s, read(input)));
export const takeWork = async (value: string) => step(value, acceptWork);
export const choosePicture = async (value: string, file: string, on: boolean) => step(value, async (s) => { if (!z.uuid().safeParse(file).success) throw new CheckoutProblem("That picture could not be found."); await pickPicture(s, file, on === true); });
export async function attachFile(value: string, form: FormData): Promise<{ id?: string; error?: string }> {
  let id = "";
  const file = form.get("file");
  if (!(file instanceof File)) return { error: "Choose a file first." };
  // Nothing on the page changes until the message is sent.
  const done = await step(value, async (s) => { id = await holdFile(s, await readFile(file)); }, false);
  return done.error ? done : { id };
}
