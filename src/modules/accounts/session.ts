import { auth } from "@clerk/nextjs/server";
import { eq } from "drizzle-orm";
import { notFound, redirect } from "next/navigation";
import { cache } from "react";
import { asPerson } from "@/db/client";
import { platformAdmins } from "@/db/schema";
import { accountFor } from "./people";
import { hasPass } from "./two-step";

export const getPerson = cache(async () => {
  const { userId, sessionId, factorVerificationAge } = await auth();
  if (!userId) return null;
  const account = await accountFor(userId);
  // Minutes since they last proved who they are. Clerk uses -1 for "never".
  const age = factorVerificationAge?.[0] ?? -1;
  return account && { ...account, sessionId, justSignedIn: age >= 0 && age <= 10 };
});

export async function requirePerson() {
  return (await getPerson()) ?? redirect("/sign-in");
}

const isAdmin = cache(async (userId: string) =>
  asPerson(userId, async (tx) => (await tx.select().from(platformAdmins).where(eq(platformAdmins.userId, userId))).length === 1),
);

/** An administrator who may still owe their second step. Only the two-step page and its actions use this. */
export async function requireAdminAccount() {
  const person = await requirePerson();
  if (!(await isAdmin(person.id))) notFound();
  return person;
}

/** Every administration page and action calls this. Anyone else sees "not found". */
export async function requireAdmin() {
  const person = await requireAdminAccount();
  if (!(await hasPass(person.sessionId, person.id))) redirect("/two-step");
  return person;
}
