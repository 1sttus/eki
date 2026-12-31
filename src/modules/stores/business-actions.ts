"use server";
import { and, eq, inArray, isNull, sql } from "drizzle-orm";
import { redirect } from "next/navigation";
import { revalidatePath } from "next/cache";
import { after } from "next/server";
import { z } from "zod";
import { asStore } from "@/db/client";
import { deliveryJobs, customers, deliveryAreas, discounts, notices, orders, refundRequests, storeProfiles, storeSettings, type Hours } from "@/db/schema";
import { env } from "@/lib/env";
import { urlFor } from "@/lib/hosts";
import { parseMoney } from "@/lib/money";
import { requirePerson } from "@/modules/accounts/session";
import { forgetMail } from "@/modules/mail/outbox";
import { sendMail } from "@/modules/mail/send";
import * as manage from "@/modules/orders/manage";
import { tell } from "@/modules/orders/messages";
import { GatewayRefused, GatewaySilent } from "@/modules/payments/gateway";
import { gateway } from "@/modules/payments/gateways";
import { sendRefund } from "@/modules/payments/service";
import { attempt, fieldErrors, text, values, type FormState } from "./form-state";
import { addSheet, readProductSheet } from "./import";
import { roleNames, type Permission, type Role } from "./permissions";
import { setStock } from "./products";
import * as service from "./service";
import { acceptInvite, changeMember, invite } from "./team";

const refresh = () => revalidatePath("/", "layout");
const enter = async (storeId: string, permission: Permission) => {
  const { person, role } = await service.requireStore(storeId, permission);
  return { storeId, personId: person.id, role, person };
};
const done = async (form: FormData, work: () => Promise<FormState | void>, ok = "Saved") => {
  const state = await attempt(form, work);
  refresh();
  return state.error || state.fields ? state : { ok, ...state };
};

// Orders

export async function moveOrder(storeId: string, orderId: string, from: string, _: FormState, form: FormData): Promise<FormState> {
  const who = await enter(storeId, "orders.edit");
  return done(form, async () => {
    const { key, to } = await manage.moveOrder(who, orderId, from);
    if (to === "accepted" || to === "ready" || to === "sent" || to === "completed") after(() => tell(storeId, key, to));
  });
}
export async function confirmMoney(storeId: string, orderId: string, _: FormState, form: FormData): Promise<FormState> {
  const who = await enter(storeId, "orders.edit");
  return done(form, async () => {
    const { key, stopped } = await manage.confirmMoney(who, orderId);
    after(() => tell(storeId, key, "paid"));
    if (stopped) return { ok: "Payment recorded, but these goods have since sold out. Refund the customer or agree something else with them." };
  }, "Payment confirmed");
}
export async function notReceived(storeId: string, orderId: string, _: FormState, form: FormData): Promise<FormState> {
  const who = await enter(storeId, "orders.edit");
  return done(form, () => manage.notReceived(who, orderId), "The customer now sees that you have not found it.");
}

const rider = z.object({ name: z.string().trim().min(2, "Enter the rider's name.").max(80), phone: z.string().trim().regex(/^\+?[\d\s()-]{7,20}$/, "Enter the rider's phone number.") });
export async function saveRider(storeId: string, orderId: string, _: FormState, form: FormData): Promise<FormState> {
  const who = await enter(storeId, "orders.edit");
  const v = values(form);
  const parsed = rider.safeParse(v);
  if (!parsed.success) return { fields: fieldErrors(parsed.error), values: v };
  return done(form, async () => {
    const key = await manage.nameRider(who, orderId, parsed.data.name, parsed.data.phone);
    after(() => tell(storeId, key, "rider"));
  }, "Saved. Your customer can see it.");
}

const sale = z.object({
  attempt: z.uuid(), method: z.enum(["cash", "transfer", "card"]), expectedMinor: z.int().min(0),
  lines: z.array(z.object({ product: z.uuid(), variant: z.uuid().nullable(), quantity: z.int().min(1).max(99) })).min(1).max(50),
  name: z.string().trim().max(80, "Use 80 characters or fewer."),
  phone: z.union([z.literal(""), z.string().trim().regex(/^\+?[\d\s()-]{7,20}$/, "Enter a phone number, like 0803 123 4567, or leave it empty.")]),
});
export async function recordSale(storeId: string, input: unknown): Promise<{ go?: string; error?: string; fields?: Record<string, string> }> {
  const who = await enter(storeId, "orders.edit");
  const parsed = sale.safeParse(input);
  if (!parsed.success) return { fields: fieldErrors(parsed.error), error: "Check the details below." };
  const { lines, ...rest } = parsed.data;
  try {
    const id = await manage.sellInPerson(who, { ...rest, wanted: lines });
    refresh();
    return { go: `/stores/${storeId}/orders/${id}/print?as=receipt&sold=1` };
  } catch (error) {
    if (error instanceof service.StoreProblem) return { error: error.message };
    throw error;
  }
}

async function refundNow(who: Awaited<ReturnType<typeof enter>>, orderId: string, amount: number, reason: string, restock = false): Promise<FormState> {
  const { key, refundId } = await manage.writeRefund(who, orderId, amount, reason, restock);
  const problem = refundId ? await sendRefund(who.storeId, refundId) : null;
  if (problem) return { error: problem };
  after(() => tell(who.storeId, key, "refunded"));
  return { ok: refundId ? `Refund sent to ${gateway.label}. It can take a few days to reach the customer.` : "Refund recorded" };
}
const readRefund = async (storeId: string, form: FormData) => {
  const { country } = await asStore(storeId, service.readStore);
  return parseMoney(String(form.get("amount") ?? ""), country.currencyDecimals);
};
export async function refundOrder(storeId: string, orderId: string, _: FormState, form: FormData): Promise<FormState> {
  const who = await enter(storeId, "refunds.make");
  const amount = await readRefund(storeId, form);
  if (!amount) return { fields: { amount: "Enter an amount in numbers, like 4500." }, values: values(form) };
  return done(form, () => refundNow(who, orderId, amount, String(form.get("reason") ?? "").trim().slice(0, 300), form.get("restock") === "on"));
}
export async function stopOrder(storeId: string, orderId: string, _: FormState, form: FormData): Promise<FormState> {
  const who = await enter(storeId, "orders.edit");
  const reason = String(form.get("reason") ?? "").trim();
  if (!reason || reason.length > 300) return { fields: { reason: "Say why, in 300 characters or fewer. The customer sees this." }, values: values(form) };
  const typed = String(form.get("amount") ?? "").trim();
  const amount = typed ? await readRefund(storeId, form) : 0;
  if (amount === null) return { fields: { amount: "Enter an amount in numbers, or 0." }, values: values(form) };
  return done(form, async () => {
    const { key, paid, declined } = await manage.stopOrder(who, orderId, reason, form.get("restock") === "on");
    after(() => tell(storeId, key, declined ? "declined" : "cancelled"));
    if (paid && amount) return refundNow(who, orderId, amount, reason);
  }, "Order cancelled");
}
export async function declineRefund(storeId: string, orderId: string, _: FormState, form: FormData): Promise<FormState> {
  const who = await enter(storeId, "refunds.make");
  const answer = String(form.get("answer") ?? "").trim();
  if (answer.length < 5 || answer.length > 300) return { fields: { answer: "Say why, in 5 to 300 characters. The customer sees this." }, values: values(form) };
  return done(form, async () => {
    const key = await manage.declineRefund(who, orderId, answer);
    after(() => tell(storeId, key, "refund_declined"));
  }, "Your answer is with the customer.");
}

// Stock

export async function saveStock(storeId: string, _: FormState, form: FormData): Promise<FormState> {
  const who = await enter(storeId, "products.edit");
  const number = (v: string | undefined) => (v === "" ? null : Number(v));
  const all = values(form);
  const changes: Parameters<typeof setStock>[2] = [];
  for (const [name, value] of Object.entries(all)) {
    const id = /^to:([0-9a-f-]{36})(?:\.([0-9a-f-]{36}))?$/.exec(name);
    if (!id) continue;
    const to = value.trim(), from = all[name.replace("to:", "from:")] ?? "";
    if (to === from) continue;
    if (!/^\d{0,7}$/.test(to) || !/^\d{0,7}$/.test(from)) return { error: "Stock is a whole number, or empty if you make to order.", values: all };
    changes.push({ product: id[1]!, variant: id[2] ?? null, from: number(from), to: number(to) });
  }
  if (!changes.length) return { ok: "Nothing had changed." };
  return done(form, async () => {
    const clashes = await asStore(storeId, async (tx) => {
      const n = await setStock(tx, who, changes);
      await service.record(tx, storeId, who.personId, "stock.set", { products: changes.length - n });
      return n;
    });
    if (clashes) return { error: `${clashes === 1 ? "One of these" : `${clashes} of these`} sold while you were typing, so ${clashes === 1 ? "it was" : "they were"} left alone. Check the new numbers and save again.` };
  }, "Stock saved");
}

export async function importProducts(storeId: string, _: FormState & { problems?: string[] }, form: FormData): Promise<FormState & { problems?: string[] }> {
  const who = await enter(storeId, "products.edit");
  const file = form.get("file");
  if (!(file instanceof File) || !file.size) return { error: "Choose a file first." };
  if (file.size > 1024 * 1024) return { error: "That file is over 1 MB. Split it into smaller ones." };
  const bytes = Buffer.from(await file.arrayBuffer());
  if (bytes.includes(0)) return { error: "That is a spreadsheet file, not a CSV. In Excel or Google Sheets, save or download it as CSV first." };
  return done(form, () => asStore(storeId, async (tx) => {
    const { store, country } = await service.readStore(tx);
    const read = readProductSheet(new TextDecoder().decode(bytes), country.currencyDecimals);
    if ("problems" in read) return { error: "Nothing was added. Fix these in your file, then send it again.", problems: read.problems.slice(0, 20) };
    const { added, skipped } = await addSheet(tx, { ...who, currency: store.currency }, read.items);
    await service.record(tx, storeId, who.personId, "products.imported", { added });
    return { ok: `Added ${added} ${added === 1 ? "product" : "products"}.${skipped ? ` Skipped ${skipped} already in your shop.` : ""}` };
  }));
}

// Customers

const customer = z.object({
  name: text(80, "Use 80 characters or fewer.").min(1, "Enter a name."),
  email: z.union([z.literal(""), z.string().trim().toLowerCase().pipe(z.email("Enter an email address, like name@example.com."))]),
  note: text(1000, "Use 1,000 characters or fewer."),
});
export async function saveCustomer(storeId: string, id: string, _: FormState, form: FormData): Promise<FormState> {
  const who = await enter(storeId, "customers.view");
  const parsed = customer.safeParse(values(form));
  if (!parsed.success) return { fields: fieldErrors(parsed.error), values: values(form) };
  return done(form, () => asStore(storeId, async (tx) => {
    const saved = await tx.update(customers).set(parsed.data).where(eq(customers.id, id));
    if (!saved.rowCount) throw new service.StoreProblem("That customer could not be found.");
    await service.record(tx, storeId, who.personId, "customer.updated");
  }));
}
/** Takes someone's personal details off their record and closed orders. The amounts stay, because tax records need them. */
export async function forgetCustomer(storeId: string, id: string, _: FormState, form: FormData): Promise<FormState> {
  const who = await enter(storeId, "store.edit");
  let cleared: string[] = [];
  const state = await done(form, () => asStore(storeId, async (tx) => {
    const theirs = await tx.select({ id: orders.id, status: orders.status, number: orders.number }).from(orders).where(eq(orders.customerId, id)).for("update");
    if (theirs.some((o) => !["completed", "cancelled", "expired"].includes(o.status))) throw new service.StoreProblem("This customer has an order on the way. Finish or cancel it first.");
    const gone = await tx.update(customers).set({ name: "Details removed", phone: "", phoneKey: null, email: "", note: "" }).where(eq(customers.id, id));
    if (!gone.rowCount) throw new service.StoreProblem("That customer could not be found.");
    if (theirs.length) {
      const ids = theirs.map((o) => o.id);
      await tx.update(orders).set({ name: "Details removed", phone: "", email: "", address: "", note: "" }).where(inArray(orders.id, ids));
      await tx.update(notices).set({ text: "Order from a customer whose details were removed" }).where(inArray(notices.orderId, ids));
      await tx.update(deliveryJobs).set({ dropoff: "", note: "" }).where(inArray(deliveryJobs.orderId, ids));
      await tx.update(refundRequests).set({ reason: "" }).where(inArray(refundRequests.orderId, ids));
      cleared = ids;
    }
    await service.record(tx, storeId, who.personId, "customer.forgotten");
  }));
  if (state.error) return state;
  // Emails are kept apart from the shop, which cannot reach them.
  if (cleared.length) await forgetMail(cleared);
  return redirect(`/stores/${storeId}/customers?removed=1`);
}

// Discounts

export async function addDiscount(storeId: string, _: FormState, form: FormData): Promise<FormState> {
  const who = await enter(storeId, "discounts.edit");
  const v = values(form);
  const code = (v.code ?? "").trim().toUpperCase();
  const fields: Record<string, string> = {};
  if (!/^[A-Z0-9-]{3,20}$/.test(code)) fields.code = "Use 3 to 20 letters, numbers or dashes, like XMAS10.";
  const uses = (v.uses ?? "").trim();
  if (uses && !/^[1-9]\d{0,6}$/.test(uses)) fields.uses = "Enter a whole number, or leave it empty.";
  const { country } = await asStore(storeId, service.readStore);
  const percent = v.kind !== "amount";
  const value = percent ? (/^\d{1,3}$/.test((v.value ?? "").trim()) ? Number(v.value) : null) : parseMoney(v.value ?? "", country.currencyDecimals);
  if (!value || (percent && value > 100)) fields.value = percent ? "Enter a number from 1 to 100." : "Enter an amount in numbers, like 1000.";
  const min = (v.min ?? "").trim() ? parseMoney(v.min!, country.currencyDecimals) : 0;
  if (min === null) fields.min = "Enter an amount in numbers, or leave it empty.";
  const until = (v.until ?? "").trim();
  if (until && (!/^\d{4}-\d{2}-\d{2}$/.test(until) || Number.isNaN(Date.parse(until)))) fields.until = "Choose a date.";
  if (Object.keys(fields).length) return { fields, values: v };
  return done(form, () => asStore(storeId, async (tx) => {
    if ((await tx.select({ id: discounts.id }).from(discounts).where(eq(discounts.code, code))).length) throw new service.StoreProblem("You already have that code. Choose another, or turn the old one back on.");
    // It works to the end of the chosen day, as the shop's own country counts it.
    await tx.insert(discounts).values({ id: crypto.randomUUID(), storeId, code, kind: percent ? "percent" : "amount", value: value!, minMinor: min!, maxUses: uses ? Number(uses) : null, endsAt: until ? (sql`(${until}::date + 1)::timestamp at time zone ${country.timezone}` as never) : null });
    await service.record(tx, storeId, who.personId, "discount.added", { code });
  }), `${code} is ready to use.`);
}
export async function switchDiscount(storeId: string, id: string, active: boolean) {
  const who = await enter(storeId, "discounts.edit");
  await asStore(storeId, async (tx) => {
    const [changed] = await tx.update(discounts).set({ active }).where(eq(discounts.id, id)).returning({ code: discounts.code });
    if (changed) await service.record(tx, storeId, who.personId, active ? "discount.on" : "discount.off", { code: changed.code });
  });
  refresh();
}

// Team

const inviteShape = z.object({
  email: z.string().trim().toLowerCase().max(200).pipe(z.email("Enter an email address, like name@example.com.")),
  role: z.enum(["administrator", "sales_manager", "inventory_manager", "order_manager"], "Choose what they will do."),
});
export async function invitePerson(storeId: string, _: FormState & { link?: string }, form: FormData): Promise<FormState & { link?: string }> {
  const who = await enter(storeId, "team.edit");
  const parsed = inviteShape.safeParse(values(form));
  if (!parsed.success) return { fields: fieldErrors(parsed.error), values: values(form) };
  const { email, role } = parsed.data;
  return done(form, async () => {
    const link = urlFor(env.baseDomain, "app", `/join/${await invite(storeId, who.personId, email, role)}`);
    const { store } = await asStore(storeId, service.readStore);
    const sent = await sendMail({ to: email, subject: `Join ${store.name} on èki`, lines: [`${who.person.name} has invited you to help run ${store.name} as ${roleNames[role].toLowerCase()}.`, "The link works for 7 days, and only with this email address."], link: { text: "Join the team", url: link } });
    return { ok: sent ? `We emailed ${email}. You can also send them this link.` : `Send this link to ${email}. It works for 7 days, and only with that email.`, link };
  });
}
export async function setMember(storeId: string, userId: string, _: FormState, form: FormData): Promise<FormState> {
  const who = await enter(storeId, "team.edit");
  const role = String(form.get("role"));
  const known = inviteShape.shape.role.safeParse(role);
  if (role !== "remove" && !known.success) return { error: "Choose a role." };
  return done(form, () => changeMember(storeId, who.personId, userId, role === "remove" ? null : (known.data as Exclude<Role, "owner">)), role === "remove" ? "Removed from the team" : "Role changed");
}
export async function joinTeam(token: string, _: FormState, form: FormData): Promise<FormState> {
  const person = await requirePerson();
  let storeId = "";
  const state = await attempt(form, async () => { storeId = await acceptInvite(person, token); });
  return storeId ? redirect(`/stores/${storeId}`) : state;
}

// Settings

const saveSettings = (storeId: string, personId: string, set: Partial<typeof storeSettings.$inferInsert>, what: string) =>
  asStore(storeId, async (tx) => {
    await tx.update(storeSettings).set({ ...set, updatedAt: sql`now()` as never }).where(eq(storeSettings.storeId, storeId));
    await service.record(tx, storeId, personId, "settings.updated", { what });
  });

export async function addArea(storeId: string, _: FormState, form: FormData): Promise<FormState> {
  const who = await enter(storeId, "store.edit");
  const v = values(form);
  const name = (v.name ?? "").trim(), note = (v.note ?? "").trim();
  const { country } = await asStore(storeId, service.readStore);
  const fee = parseMoney(v.fee ?? "", country.currencyDecimals);
  const fields: Record<string, string> = {};
  if (!name || name.length > 60) fields.name = "Enter a place, like Ikeja, in 60 characters or fewer.";
  if (fee === null) fields.fee = "Enter an amount in numbers. Use 0 if delivery is free.";
  if (note.length > 100) fields.note = "Use 100 characters or fewer.";
  if (Object.keys(fields).length) return { fields, values: v };
  return done(form, () => asStore(storeId, async (tx) => {
    const now = await tx.select({ sort: deliveryAreas.sort }).from(deliveryAreas);
    if (now.length >= 60) throw new service.StoreProblem("A shop can have up to 60 delivery areas.");
    await tx.insert(deliveryAreas).values({ id: crypto.randomUUID(), storeId, name, feeMinor: fee!, note, sort: Math.max(0, ...now.map((a) => a.sort + 1)) });
    await service.record(tx, storeId, who.personId, "settings.updated", { what: "delivery areas" });
  }), `Added ${name}`);
}
export async function removeArea(storeId: string, id: string) {
  const who = await enter(storeId, "store.edit");
  await asStore(storeId, async (tx) => {
    const gone = await tx.delete(deliveryAreas).where(eq(deliveryAreas.id, id));
    if (gone.rowCount) await service.record(tx, storeId, who.personId, "settings.updated", { what: "delivery areas" });
  });
  refresh();
}
export async function savePickup(storeId: string, _: FormState, form: FormData): Promise<FormState> {
  const who = await enter(storeId, "store.edit");
  const note = String(form.get("note") ?? "").trim();
  if (note.length > 300) return { fields: { note: "Use 300 characters or fewer." }, values: values(form) };
  return done(form, () => saveSettings(storeId, who.personId, { pickup: form.get("pickup") === "on", pickupNote: note }, "collection"));
}

export async function saveCustomerRider(storeId: string, _: FormState, form: FormData): Promise<FormState> {
  const who = await enter(storeId, "store.edit");
  return done(form, () => saveSettings(storeId, who.personId, { customerRider: form.get("rider") === "on" }, "customers' riders"));
}

/** Where money goes is the owner's alone to change. */
export async function saveBank(storeId: string, _: FormState, form: FormData): Promise<FormState> {
  const who = await enter(storeId, "bank.edit");
  const v = values(form);
  const on = v.transfer === "on";
  const bankName = (v.bankName ?? "").trim(), bankAccountNumber = (v.bankAccountNumber ?? "").replace(/[\s-]/g, "").toUpperCase(), bankAccountName = (v.bankAccountName ?? "").trim();
  const fields: Record<string, string> = {};
  if (on && !bankName) fields.bankName = "Enter the bank's name.";
  if (on && !bankAccountName) fields.bankAccountName = "Enter the name on the account.";
  if ((on || bankAccountNumber) && !/^[A-Z0-9]{6,34}$/.test(bankAccountNumber)) fields.bankAccountNumber = "Enter the account number, without spaces.";
  if (bankName.length > 80 || bankAccountName.length > 120) return { error: "Those details are too long.", values: v };
  if (Object.keys(fields).length) return { fields, values: v };
  return done(form, () => saveSettings(storeId, who.personId, { payTransfer: on, bankName, bankAccountNumber, bankAccountName }, "bank transfer details"));
}
export async function savePayOnDelivery(storeId: string, _: FormState, form: FormData): Promise<FormState> {
  const who = await enter(storeId, "store.edit");
  return done(form, () => saveSettings(storeId, who.personId, { payOnDelivery: form.get("delivery") === "on" }, "pay on delivery"));
}

/** Looks the account up with the bank first. Nothing is saved until the owner has seen whose name is on it. */
export async function connectPaystack(storeId: string, _: FormState & { found?: string }, form: FormData): Promise<FormState & { found?: string }> {
  const who = await enter(storeId, "bank.edit");
  const v = values(form);
  const number = (v.number ?? "").replace(/\s/g, "");
  if (!/^\d{6,20}$/.test(number)) return { fields: { number: "Enter the account number in digits." }, values: v };
  try {
    const { store, settings } = await asStore(storeId, async (tx) => ({ ...(await service.readStore(tx)), settings: (await tx.select().from(storeSettings))[0]! }));
    const bank = (await gateway.banks(store.currency)).find((b) => b.code === v.bank);
    if (!bank) return { fields: { bank: "Choose your bank." }, values: v };
    const name = await gateway.accountName(number, bank.code);
    if (v.agreed !== name) return { found: name, values: v };
    const code = await gateway.connect(settings.paystackSubaccount, { name: store.name, bank: bank.code, number });
    await saveSettings(storeId, who.personId, { paystackSubaccount: code, payoutBank: bank.name, payoutName: name, payoutLast4: number.slice(-4), payOnline: true }, "online payment account");
  } catch (error) {
    if (error instanceof GatewayRefused) return { error: `${gateway.label} could not accept that account: ${error.message}`, values: v };
    if (error instanceof GatewaySilent) return { error: `${gateway.label} is not answering. Try again in a few minutes.`, values: v };
    throw error;
  }
  refresh();
  return { ok: "Online payment is on. Your money goes straight to this account." };
}
export async function switchOnline(storeId: string, on: boolean) {
  const who = await enter(storeId, "bank.edit");
  const { paystackSubaccount } = await asStore(storeId, async (tx) => (await tx.select().from(storeSettings))[0]!);
  if (paystackSubaccount) await saveSettings(storeId, who.personId, { payOnline: on }, on ? "online payment on" : "online payment off");
  refresh();
}

export async function saveHours(storeId: string, _: FormState, form: FormData): Promise<FormState> {
  const who = await enter(storeId, "store.edit");
  const time = /^([01]\d|2[0-3]):[0-5]\d$/;
  const hours: Hours = [];
  for (let i = 0; i < 7; i++) {
    if (form.get(`open-${i}`) !== "on") { hours.push(null); continue; }
    const from = String(form.get(`from-${i}`) ?? ""), to = String(form.get(`to-${i}`) ?? "");
    if (!time.test(from) || !time.test(to) || from === to) return { error: "Give each open day an opening and a closing time.", values: values(form) };
    hours.push([from, to]);
  }
  return done(form, () => asStore(storeId, async (tx) => {
    await tx.update(storeProfiles).set({ hours: hours.some(Boolean) ? hours : null, updatedAt: sql`now()` }).where(eq(storeProfiles.storeId, storeId));
    await service.record(tx, storeId, who.personId, "settings.updated", { what: "opening hours" });
  }));
}
const seo = z.object({ seoTitle: text(70, "Use 70 characters or fewer."), seoDescription: text(160, "Use 160 characters or fewer.") });
export async function saveSearch(storeId: string, _: FormState, form: FormData): Promise<FormState> {
  const who = await enter(storeId, "store.edit");
  const parsed = seo.safeParse(values(form));
  if (!parsed.success) return { fields: fieldErrors(parsed.error), values: values(form) };
  return done(form, () => asStore(storeId, async (tx) => {
    await tx.update(storeProfiles).set({ ...parsed.data, updatedAt: sql`now()` }).where(eq(storeProfiles.storeId, storeId));
    await service.record(tx, storeId, who.personId, "settings.updated", { what: "search results" });
  }));
}
export async function saveNotices(storeId: string, _: FormState, form: FormData): Promise<FormState> {
  const who = await enter(storeId, "store.edit");
  const low = String(form.get("low") ?? "").trim();
  if (!/^\d{1,3}$/.test(low)) return { fields: { low: "Enter a whole number, from 0 to 999." }, values: values(form) };
  return done(form, () => saveSettings(storeId, who.personId, { lowStock: Number(low), emailOrders: form.get("orders") === "on", emailCustomers: form.get("customers") === "on" }, "notifications"));
}
export async function readNotices(storeId: string) {
  await enter(storeId, "store.view");
  await asStore(storeId, (tx) => tx.update(notices).set({ readAt: sql`now()` as never }).where(and(eq(notices.storeId, storeId), isNull(notices.readAt))));
  refresh();
}
