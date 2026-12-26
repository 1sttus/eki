import { and, asc, count, desc, eq, ilike, isNotNull, isNull, or, sql } from "drizzle-orm";
import { asAdmin } from "@/db/client";
import { auditLog, marketListings, products, storeDomains, storeMembers, storeProfiles, stores, users } from "@/db/schema";

const like = (q: string) => `%${q.replace(/[\\%_]/g, "\\$&")}%`;
const PAGE = 50;
/** Open shops that have asked for the market since anyone last decided. */
const waiting = and(isNotNull(stores.publishedAt), isNull(stores.suspendedAt), sql`${marketListings.askedAt} > coalesce(${marketListings.decidedAt}, '-infinity')`,
  sql`not (${marketListings.approved} and coalesce(${marketListings.paidUntil}, 'infinity') >= current_date)`);

export const overview = () =>
  asAdmin(async (tx) => {
    const n = async (query: Promise<{ n: number }[]>) => (await query)[0]!.n;
    return {
      people: await n(tx.select({ n: count(users.id) }).from(users)),
      shops: await n(tx.select({ n: count() }).from(stores)),
      open: await n(tx.select({ n: count() }).from(stores).where(and(isNotNull(stores.publishedAt), isNull(stores.suspendedAt)))),
      waiting: await n(tx.select({ n: count() }).from(stores).innerJoin(marketListings, eq(marketListings.storeId, stores.id)).where(waiting)),
      suspended: await n(tx.select({ n: count() }).from(stores).where(isNotNull(stores.suspendedAt))),
    };
  });

const storeRow = {
  id: stores.id, name: stores.name, category: stores.category, createdAt: stores.createdAt, publishedAt: stores.publishedAt,
  suspendedAt: stores.suspendedAt, suspendedReason: stores.suspendedReason, slug: storeDomains.slug, owner: users.name, ownerEmail: users.email,
  listing: { askedAt: marketListings.askedAt, decidedAt: marketListings.decidedAt, approved: marketListings.approved, paidUntil: marketListings.paidUntil, paymentNote: marketListings.paymentNote, reason: marketListings.reason },
};

export const findStores = (q: string, asking = false) =>
  asAdmin((tx) =>
    tx
      .select(storeRow)
      .from(stores)
      .innerJoin(users, eq(users.id, stores.createdBy))
      .leftJoin(storeDomains, and(eq(storeDomains.storeId, stores.id), storeDomains.isPrimary))
      .leftJoin(marketListings, eq(marketListings.storeId, stores.id))
      .where(and(q ? or(ilike(stores.name, like(q)), ilike(storeDomains.slug, like(q)), ilike(users.email, like(q))) : undefined, asking ? waiting : undefined))
      .orderBy(asking ? asc(marketListings.askedAt) : desc(stores.createdAt))
      .limit(PAGE),
  );

export const storeDetail = (id: string) =>
  asAdmin(async (tx) => {
    const [store] = await tx
      .select({ ...storeRow, city: storeProfiles.city, region: storeProfiles.region, phone: storeProfiles.phone, email: storeProfiles.email })
      .from(stores)
      .innerJoin(users, eq(users.id, stores.createdBy))
      .innerJoin(storeProfiles, eq(storeProfiles.storeId, stores.id))
      .leftJoin(storeDomains, and(eq(storeDomains.storeId, stores.id), storeDomains.isPrimary))
      .leftJoin(marketListings, eq(marketListings.storeId, stores.id))
      .where(eq(stores.id, id));
    if (!store) return null;
    const [items] = await tx.select({ n: count() }).from(products).where(and(eq(products.storeId, id), isNull(products.deletedAt)));
    const [members] = await tx.select({ n: count() }).from(storeMembers).where(eq(storeMembers.storeId, id));
    return { ...store, products: items!.n, members: members!.n };
  });

export const findPeople = (q: string) =>
  asAdmin((tx) =>
    tx
      .select({ id: users.id, name: users.name, email: users.email, phone: users.phone, createdAt: users.createdAt })
      .from(users)
      .where(q ? or(ilike(users.name, like(q)), ilike(users.email, like(q))) : undefined)
      .orderBy(desc(users.createdAt))
      .limit(PAGE),
  );

export const activity = (storeId?: string) =>
  asAdmin((tx) =>
    tx
      .select({ id: auditLog.id, at: auditLog.at, action: auditLog.action, kind: auditLog.actorKind, details: auditLog.details, storeId: auditLog.storeId, store: stores.name, person: users.name })
      .from(auditLog)
      .leftJoin(stores, eq(stores.id, auditLog.storeId))
      .leftJoin(users, eq(users.id, auditLog.actorId))
      .where(storeId ? eq(auditLog.storeId, storeId) : undefined)
      .orderBy(desc(auditLog.id))
      .limit(100),
  );
