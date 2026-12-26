"use server";
import QRCode from "qrcode";
import { redirect } from "next/navigation";
import { asAdmin } from "@/db/client";
import { auditLog } from "@/db/schema";
import { requireAdminAccount } from "./session";
import { begin, verify } from "./two-step";

export async function startTwoStep() {
  const person = await requireAdminAccount();
  // Someone who finds an open laptop must not be able to attach their own phone.
  if (!person.justSignedIn) return null;
  const made = await begin(person.id);
  if (!made) return null;
  const uri = `otpauth://totp/%C3%A8ki:${encodeURIComponent(person.email)}?secret=${made.key}&issuer=%C3%A8ki`;
  return { ...made, qr: await QRCode.toDataURL(uri, { margin: 1, width: 220 }) };
}

export async function enterCode(_: string, form: FormData): Promise<string> {
  const person = await requireAdminAccount();
  const result = await verify(person.id, person.sessionId, String(form.get("code") ?? "").slice(0, 40));
  if (result === "locked") return "Too many wrong codes. Wait 15 minutes, then try again.";
  if (result === "wrong") return "That code is not right. Wait for the next one and try again.";
  if (result === "first") await asAdmin((tx) => tx.insert(auditLog).values({ actorId: person.id, actorKind: "admin", action: "admin.two_step_on", details: {} }));
  redirect("/");
}
