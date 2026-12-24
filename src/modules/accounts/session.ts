import { eq } from "drizzle-orm";
import { headers } from "next/headers";
import { notFound, redirect } from "next/navigation";
import { cache } from "react";
import { asPerson } from "@/db/client";
import { platformAdmins } from "@/db/schema";
import { auth } from "./auth";

export const getPerson = cache(async () => {
  const session = await auth().api.getSession({ headers: await headers() });
  return session?.user ?? null;
});

export async function requirePerson() {
  return (await getPerson()) ?? redirect("/sign-in");
}

export const isAdmin = cache(async (userId: string) =>
  asPerson(userId, async (tx) => (await tx.select().from(platformAdmins).where(eq(platformAdmins.userId, userId))).length === 1),
);

/** Every administration page and action calls this. Anyone else sees "not found". */
export async function requireAdmin() {
  const person = await requirePerson();
  if (!(await isAdmin(person.id))) notFound();
  if (!person.twoFactorEnabled) redirect("/two-step");
  return person;
}
