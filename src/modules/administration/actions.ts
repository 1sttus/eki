"use server";
import { eq, sql } from "drizzle-orm";
import { revalidatePath } from "next/cache";
import { asAdmin } from "@/db/client";
import { auditLog, stores } from "@/db/schema";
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
