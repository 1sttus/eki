import { createHash, randomBytes } from "node:crypto";
import { and, count, desc, eq, gt, isNull, ne, sql } from "drizzle-orm";
import { asPerson, asStore, type Tx } from "@/db/client";
import { storeInvites, storeMembers } from "@/db/schema";
import type { Role } from "./permissions";
import { record, StoreProblem } from "./service";

const MOST_PEOPLE = 20;
const hash = (token: string) => createHash("sha256").update(token).digest("hex");
export interface Member extends Record<string, unknown> { user_id: string; name: string; email: string; role: Role }

export const listTeam = async (tx: Tx) => (await tx.execute<Member>(sql`select * from team()`)).rows;
export const listInvites = (tx: Tx) =>
  tx.select({ id: storeInvites.id, email: storeInvites.email, role: storeInvites.role, expiresAt: storeInvites.expiresAt }).from(storeInvites)
    .where(and(isNull(storeInvites.acceptedAt), gt(storeInvites.expiresAt, sql`now()`))).orderBy(desc(storeInvites.createdAt));

/** Makes an invitation. Its link is given back once and only a scrambled form of it is kept. */
export async function invite(storeId: string, personId: string, email: string, role: Exclude<Role, "owner">) {
  const token = randomBytes(24).toString("base64url");
  await asStore(storeId, async (tx) => {
    const team = await listTeam(tx);
    if (team.some((m) => m.email.toLowerCase() === email)) throw new StoreProblem("That person is already on your team.");
    // A new invitation replaces the old one.
    await tx.delete(storeInvites).where(and(eq(storeInvites.email, email), isNull(storeInvites.acceptedAt)));
    const [waiting] = await tx.select({ n: count() }).from(storeInvites).where(and(isNull(storeInvites.acceptedAt), gt(storeInvites.expiresAt, sql`now()`)));
    if (team.length + waiting!.n >= MOST_PEOPLE) throw new StoreProblem(`A shop can have up to ${MOST_PEOPLE} people.`);
    await tx.insert(storeInvites).values({ id: crypto.randomUUID(), storeId, email, role, tokenHash: hash(token), invitedBy: personId, expiresAt: sql`now() + interval '7 days'` as never });
    await record(tx, storeId, personId, "team.invited", { role });
  });
  return token;
}

export async function findInvite(personId: string, token: string) {
  if (!/^[\w-]{32}$/.test(token)) return null;
  const found = await asPerson(personId, (tx) => tx.execute<{ id: string; store_id: string; store_name: string; email: string; role: Role }>(sql`select * from invite_by_token(${hash(token)})`));
  return found.rows[0] ?? null;
}

/** Joins the shop, once. Only the person whose confirmed email was invited can use the link. */
export async function acceptInvite(person: { id: string; email: string }, token: string) {
  const found = await findInvite(person.id, token);
  if (!found) throw new StoreProblem("This invitation has been used or has run out. Ask for a new one.");
  if (found.email !== person.email.toLowerCase()) throw new StoreProblem("This invitation was sent to a different email. Sign in with that one.");
  await asStore(found.store_id, async (tx) => {
    const used = await tx.update(storeInvites).set({ acceptedAt: sql`now()` as never }).where(and(eq(storeInvites.id, found.id), isNull(storeInvites.acceptedAt), gt(storeInvites.expiresAt, sql`now()`)));
    if (!used.rowCount) throw new StoreProblem("This invitation has been used or has run out. Ask for a new one.");
    await tx.insert(storeMembers).values({ storeId: found.store_id, userId: person.id, role: found.role }).onConflictDoNothing();
    await record(tx, found.store_id, person.id, "team.joined", { role: found.role });
  });
  return found.store_id;
}

/** Changes someone's role, or takes them off the team. The owner, and the person doing it, are never touched. */
export const changeMember = (storeId: string, personId: string, userId: string, role: Exclude<Role, "owner"> | null) =>
  asStore(storeId, async (tx) => {
    if (userId === personId) throw new StoreProblem("Someone else has to change your own role.");
    const who = and(eq(storeMembers.userId, userId), ne(storeMembers.role, "owner"));
    const done = role ? await tx.update(storeMembers).set({ role }).where(who) : await tx.delete(storeMembers).where(who);
    if (!done.rowCount) throw new StoreProblem("That person's role cannot be changed.");
    await record(tx, storeId, personId, role ? "team.role" : "team.removed", role ? { role } : {});
  });
