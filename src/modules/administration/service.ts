import { and, count, desc, eq, ilike, isNotNull, isNull, or } from "drizzle-orm";
import { asAdmin } from "@/db/client";
import { auditLog, products, storeDomains, storeMembers, storeProfiles, stores, users } from "@/db/schema";

const like = (q: string) => `%${q.replace(/[\\%_]/g, "\\$&")}%`;
const PAGE = 50;

export const overview = () =>
  asAdmin(async (tx) => {
    const n = async (query: Promise<{ n: number }[]>) => (await query)[0]!.n;
    return {
      people: await n(tx.select({ n: count(users.id) }).from(users)),
      shops: await n(tx.select({ n: count() }).from(stores)),
      open: await n(tx.select({ n: count() }).from(stores).where(and(isNotNull(stores.publishedAt), isNull(stores.suspendedAt)))),
      suspended: await n(tx.select({ n: count() }).from(stores).where(isNotNull(stores.suspendedAt))),
    };
  });

const storeRow = {
  id: stores.id, name: stores.name, category: stores.category, createdAt: stores.createdAt, publishedAt: stores.publishedAt,
  suspendedAt: stores.suspendedAt, suspendedReason: stores.suspendedReason, slug: storeDomains.slug, owner: users.name, ownerEmail: users.email,
};

export const findStores = (q: string) =>
  asAdmin((tx) =>
    tx
      .select(storeRow)
      .from(stores)
      .innerJoin(users, eq(users.id, stores.createdBy))
      .leftJoin(storeDomains, and(eq(storeDomains.storeId, stores.id), storeDomains.isPrimary))
      .where(q ? or(ilike(stores.name, like(q)), ilike(storeDomains.slug, like(q)), ilike(users.email, like(q))) : undefined)
      .orderBy(desc(stores.createdAt))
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
      .where(eq(stores.id, id));
    if (!store) return null;
    const [items] = await tx.select({ n: count() }).from(products).where(and(eq(products.storeId, id), isNull(products.deletedAt)));
    const [members] = await tx.select({ n: count() }).from(storeMembers).where(eq(storeMembers.storeId, id));
    return { ...store, products: items!.n, members: members!.n };
  });

export const findPeople = (q: string) =>
  asAdmin((tx) =>
    tx
      .select({ id: users.id, name: users.name, email: users.email, phone: users.phone, emailVerified: users.emailVerified, createdAt: users.createdAt })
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
