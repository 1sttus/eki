"use server";
import { and, eq, ne, sql } from "drizzle-orm";
import { revalidatePath } from "next/cache";
import { asAdmin } from "@/db/client";
import { auditLog, mails } from "@/db/schema";
import { requireAdmin } from "@/modules/accounts/session";
import { deliverMail } from "@/modules/mail/outbox";
import { send } from "@/modules/mail/send";
import { GatewayRefused, isGatewayError } from "@/modules/payments/gateway";
import { gateway } from "@/modules/payments/gateways";
import type { FormState } from "@/modules/stores/form-state";

/** Asks the payment company for something harmless, to prove that the key works. */
export async function testPayments(): Promise<FormState> {
  await requireAdmin();
  try {
    await gateway.check();
    return { ok: `${gateway.label} answered, and accepts the key.` };
  } catch (error) {
    if (!isGatewayError(error)) throw error;
    return { error: error instanceof GatewayRefused ? `${gateway.label} said no: ${error.message}` : `${gateway.label} did not answer. Try again in a few minutes.` };
  }
}

export async function testMail(): Promise<FormState> {
  const admin = await requireAdmin();
  const sent = await send({ to: admin.email, subject: "A test email from èki", lines: ["This is a test. If you can read it, èki can send email.", "Check that it did not land in spam."] }, crypto.randomUUID());
  return sent.ok ? { ok: `Sent to ${admin.email}. Check that it arrives, and not in spam.` } : { error: `It was not sent. ${sent.problem}` };
}

export async function sendAgain(id: string): Promise<FormState> {
  const admin = await requireAdmin();
  const found = await asAdmin(async (tx) => {
    const changed = await tx.update(mails).set({ status: "waiting", tries: 0, nextAt: sql`now()`, createdAt: sql`now()`, problem: "" }).where(and(eq(mails.id, id), ne(mails.status, "sent"))).returning({ storeId: mails.storeId });
    if (changed[0]) await tx.insert(auditLog).values({ actorId: admin.id, actorKind: "admin", action: "mail.again", storeId: changed[0].storeId, details: {} });
    return changed.length > 0;
  });
  const sent = found ? await deliverMail([id]) : 0;
  revalidatePath("/", "layout");
  return !found ? { error: "This email has already gone out." } : sent ? { ok: "Sent" } : { error: "It still would not send. The reason is shown here." };
}
