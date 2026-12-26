"use server";
import { eq, sql } from "drizzle-orm";
import { revalidatePath } from "next/cache";
import { asAdmin } from "@/db/client";
import { auditLog, marketListings, stores } from "@/db/schema";
import { requireAdmin } from "@/modules/accounts/session";
import type { FormState } from "@/modules/stores/actions";

export async function setSuspended(storeId: string, suspend: boolean, _: FormState, form: FormData): Promise<FormState> {
  const admin = await requireAdmin();
  const reason = String(form.get("reason") ?? "").trim().slice(0, 300);
  if (reason.length < 5) return { fields: { reason: "Give a reason. It is kept in the activity log." } };
  await asAdmin(async (tx) => {
    const changed = await tx
      .update(stores)
      .set(suspend ? { suspendedAt: sql`now()`, suspendedReason: reason } : { suspendedAt: null, suspendedReason: null })
      .where(eq(stores.id, storeId))
      .returning({ id: stores.id });
    if (changed.length)
      await tx.insert(auditLog).values({
        actorId: admin.id, actorKind: "admin", action: suspend ? "store.suspended" : "store.reinstated", storeId, details: { reason },
      });
  });
  revalidatePath("/", "layout");
  return { ok: suspend ? "Shop suspended" : "Shop reinstated" };
}

/** Puts a shop on the market once its subscription is paid, or changes the day it is paid up to. */
export async function approveForMarket(storeId: string, _: FormState, form: FormData): Promise<FormState> {
  const admin = await requireAdmin();
  const until = String(form.get("until") ?? ""), note = String(form.get("note") ?? "").trim().slice(0, 200);
  const values = { until, note };
  const today = new Date().toISOString().slice(0, 10);
  const real = /^20\d\d-\d\d-\d\d$/.test(until) && !Number.isNaN(Date.parse(until)) && new Date(until).toISOString().startsWith(until);
  if (!real || until < today) return { fields: { until: "Choose the last day the subscription covers, today or later." }, values };
  if (note.length < 3) return { fields: { note: "Say how it was paid, like: bank transfer, reference 1234." }, values };
  const done = await decide(storeId, admin.id, { approved: true, paidUntil: until, paymentNote: note, reason: "" }, "market.approved", { until, note });
  return done ? { ok: "This shop is on the market." } : { error: "That shop no longer exists." };
}

/** Refuses a request, or takes a shop off the market. */
export async function refuseForMarket(storeId: string, _: FormState, form: FormData): Promise<FormState> {
  const admin = await requireAdmin();
  const reason = String(form.get("why") ?? "").trim().slice(0, 300);
  if (reason.length < 5) return { fields: { why: "Give a reason. The owner will see it." } };
  const done = await decide(storeId, admin.id, { approved: false, reason }, "market.refused", { reason });
  return done ? { ok: "This shop is not on the market. The owner can see your reason." } : { error: "That shop no longer exists." };
}

async function decide(storeId: string, admin: string, set: Partial<typeof marketListings.$inferInsert>, action: string, details: Record<string, string>) {
  const done = await asAdmin(async (tx) => {
    if (!(await tx.select({ id: stores.id }).from(stores).where(eq(stores.id, storeId))).length) return false;
    const row = { ...set, decidedAt: sql`now()` };
    await tx.insert(marketListings).values({ storeId, ...row }).onConflictDoUpdate({ target: marketListings.storeId, set: row });
    await tx.insert(auditLog).values({ actorId: admin, actorKind: "admin", action, storeId, details });
    return true;
  });
  revalidatePath("/", "layout");
  return done;
}
