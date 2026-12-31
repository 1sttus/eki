"use server";
import { revalidatePath } from "next/cache";
import { after } from "next/server";
import { z } from "zod";
import { eq } from "drizzle-orm";
import { asCheckout, asStore, type Tx } from "@/db/client";
import { countries, stores } from "@/db/schema";
import { parseMoney } from "@/lib/money";
import { requireAdmin, requirePerson } from "@/modules/accounts/session";
import { shopOfOrder } from "@/modules/orders/checkout";
import { fieldErrors, text, values, type FormState } from "@/modules/stores/form-state";
import { requireStore } from "@/modules/stores/service";
import * as people from "./people";
import { hasPlate, isVehicle, refusals, type Vehicle } from "./words";

/** The key in the customer's link is their permission, and only for that one order. */
const bagKey = async (key: string) => (/^[\w-]{32}$/.test(key) ? shopOfOrder(key) : null);
const readShopMoney = async (tx: Tx) => (await tx.select({ decimals: countries.currencyDecimals }).from(stores).innerJoin(countries, eq(countries.code, stores.country)))[0]!;
const phone = z.string().trim().regex(/^\+?[\d\s()-]{7,20}$/, "Enter a phone number, like 0803 123 4567.");
const details = z.object({
  name: text(80, "Use 80 characters or fewer.").min(2, "Enter your full name."), phone,
  vehicle: z.string().refine(isVehicle, "Choose how you deliver."), plate: text(15, "Use 15 characters or fewer.").transform((v) => v.toUpperCase()),
  region: text(60, "Use 60 characters or fewer.").min(2, "Enter your state."), areas: text(200, "Use 200 characters or fewer.").min(2, "Name the areas you deliver to."), about: text(300, "Use 300 characters or fewer."),
});
const refresh = () => revalidatePath("/", "layout");
const safely = async (work: () => Promise<unknown>): Promise<string | null> => {
  try { await work(); return null; } catch (error) { if (error instanceof people.DeliveryProblem) return error.message; throw error; }
};

export async function saveDelivering(_: FormState, form: FormData): Promise<FormState> {
  const person = await requirePerson();
  const v = values(form), parsed = details.safeParse(v);
  const fields = parsed.success ? {} : fieldErrors(parsed.error);
  if (isVehicle(v.vehicle) && hasPlate(v.vehicle) && !v.plate?.trim()) fields.plate = "Enter the number on your vehicle.";
  const known = await people.readCourier(person.id);
  if (!known && v.agree !== "on") return { fields, values: v, error: "Tick the box to accept the èki policies." };
  if (!parsed.success || Object.keys(fields).length) return { fields, values: v };
  const vehicle = parsed.data.vehicle as Vehicle;
  await people.saveCourier(person.id, { ...parsed.data, vehicle, plate: hasPlate(vehicle) ? parsed.data.plate : "" });
  refresh();
  return { ok: "Saved" };
}
export async function switchWork(on: boolean) {
  await people.setAvailable((await requirePerson()).id, on);
  refresh();
}
export async function takeStep(job: string, step: people.Step, _: FormState): Promise<FormState> {
  const person = await requirePerson();
  if (!z.uuid().safeParse(job).success || !["accept", "decline", "collect", "deliver"].includes(step)) return { error: refusals.gone };
  const said = await people.stepJob(person.id, job, step);
  refresh();
  return said === "ok" ? {} : { error: refusals[said] ?? refusals.changed };
}

const booking = z.object({ courier: z.uuid("Choose someone."), note: text(300, "Use 300 characters or fewer.") });
/** The shop asks someone on èki to deliver an order. */
export async function askToDeliver(storeId: string, orderId: string, _: FormState, form: FormData): Promise<FormState> {
  await requireStore(storeId, "orders.edit");
  const v = values(form), parsed = booking.safeParse(v);
  const fields = parsed.success ? {} : fieldErrors(parsed.error);
  const fee = parseMoney(v.fee ?? "", (await asStore(storeId, readShopMoney)).decimals);
  if (fee === null) fields.fee = "Enter what you will pay, in numbers.";
  if (!parsed.success || fee === null || !z.uuid().safeParse(orderId).success) return { fields, values: v };
  const problem = await safely(async () => {
    const { job } = await people.shopBooks(storeId, orderId, { ...parsed.data, feeMinor: fee });
    after(() => people.tellCourier(storeId, orderId, job));
  });
  refresh();
  return problem ? { error: problem, values: v } : { ok: "Asked. You will see the answer here." };
}
export async function stopAsking(storeId: string, orderId: string, _: FormState): Promise<FormState> {
  await requireStore(storeId, "orders.edit");
  const problem = z.uuid().safeParse(orderId).success ? await safely(() => people.shopTakesBack(storeId, orderId)) : "That order could not be found.";
  refresh();
  return problem ? { error: problem } : {};
}

/** The customer asks. They hold the order's key, which is what lets them see it at all. */
export async function customerAsks(key: string, input: { courier: string; fee: string; dropoff: string; note: string }): Promise<{ error?: string }> {
  const storeId = await bagKey(key);
  const parsed = z.object({ courier: z.uuid(), fee: z.string().max(20), dropoff: z.string().trim().min(5).max(400), note: z.string().trim().max(300) }).safeParse(input);
  if (!storeId) return { error: "That order could not be found." };
  if (!parsed.success) return { error: "Choose someone, and say where the order should be brought." };
  const fee = parseMoney(parsed.data.fee, (await asCheckout(storeId, key, readShopMoney)).decimals);
  if (fee === null) return { error: "Enter what you will pay them, in numbers." };
  const problem = await safely(async () => {
    const { job, orderId } = await people.customerBooks(storeId, key, { ...parsed.data, feeMinor: fee });
    after(() => people.tellCourier(storeId, orderId, job));
  });
  refresh();
  return problem ? { error: problem } : {};
}
export async function customerStops(key: string): Promise<{ error?: string }> {
  const storeId = await bagKey(key);
  const problem = storeId ? await safely(() => people.customerTakesBack(storeId, key)) : "That order could not be found.";
  refresh();
  return problem ? { error: problem } : {};
}

export async function decideCourier(id: string, approve: boolean, _: FormState, form: FormData): Promise<FormState> {
  const admin = await requireAdmin();
  const reason = String(form.get("reason") ?? "").trim().slice(0, 300);
  if (!approve && reason.length < 5) return { fields: { reason: "Give a reason. They will see it." } };
  if (!z.uuid().safeParse(id).success || !(await people.decide(admin.id, id, approve ? "approved" : "refused", approve ? "" : reason))) return { error: "That person could not be found." };
  refresh();
  return { ok: approve ? "Approved" : "They cannot take deliveries. They can see your reason." };
}
