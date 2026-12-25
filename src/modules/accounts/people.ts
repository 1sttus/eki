import { clerkClient } from "@clerk/nextjs/server";
import { asAuth } from "@/db/client";

export interface Account {
  id: string;
  name: string;
  email: string;
  phone: string | null;
}

const REFRESH = 24 * 60 * 60 * 1000;
const clean = (value: unknown, max: number) => (typeof value === "string" ? value.replace(/\s+/g, " ").trim().slice(0, max) : "");

/** EKI's own record of a signed-in Clerk user, made on their first visit and refreshed daily. */
export async function accountFor(clerkId: string): Promise<Account | null> {
  const found = await asAuth((db) => db.query(`select id, name, email, phone, "updatedAt" from "user" where clerk_id = $1`, [clerkId]));
  const known = found.rows[0];
  if (known && Date.now() - known.updatedAt.getTime() < REFRESH) return known;

  let user;
  try {
    user = await (await clerkClient()).users.getUser(clerkId);
  } catch (error) {
    if ((error as { status?: number }).status === 404) return null;
    // The session is already proven. An outage at Clerk should not lock out someone we know.
    if (known) return known;
    throw error;
  }
  const address = user.primaryEmailAddress;
  if (address?.verification?.status !== "verified") return null;
  const email = address.emailAddress.toLowerCase();
  const name = clean(`${user.firstName ?? ""} ${user.lastName ?? ""}`, 80) || email.split("@")[0]!;
  // People type their own phone number, and nobody has checked it.
  const phone = clean(user.unsafeMetadata.phone, 20) || null;
  const { rows } = await asAuth((db) => db.query(
    `insert into "user" (clerk_id, name, email, phone) values ($1, $2, $3, $4)
     on conflict (clerk_id) do update set name = excluded.name, email = excluded.email, phone = excluded.phone, "updatedAt" = now()
     returning id, name, email, phone`,
    [clerkId, name, email, phone],
  ));
  return rows[0];
}
