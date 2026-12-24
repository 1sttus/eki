import { and, asc, eq, getTableColumns, gt, isNull, or, sql } from "drizzle-orm";
import { cache } from "react";
import { asPublic } from "@/db/client";
import { countries, products, storeDomains, storeProfiles, stores } from "@/db/schema";

/** An open shop as visitors see it, or null. Closed, suspended and missing shops look the same. */
export const getOpenShop = cache((slug: string) =>
  asPublic(async (tx) => {
    const [found] = await tx
      .select({ storeId: storeDomains.storeId, isPrimary: storeDomains.isPrimary })
      .from(storeDomains)
      .where(and(eq(storeDomains.slug, slug), or(isNull(storeDomains.expiresAt), gt(storeDomains.expiresAt, sql`now()`))));
    if (!found) return null;
    const [shop] = await tx
      .select({
        id: stores.id, name: stores.name, template: stores.template, currency: stores.currency,
        profile: getTableColumns(storeProfiles), country: getTableColumns(countries), slug: storeDomains.slug,
      })
      .from(stores)
      .innerJoin(storeProfiles, eq(storeProfiles.storeId, stores.id))
      .innerJoin(countries, eq(countries.code, stores.country))
      .innerJoin(storeDomains, and(eq(storeDomains.storeId, stores.id), storeDomains.isPrimary))
      .where(eq(stores.id, found.storeId));
    if (!shop) return null;
    const items = await tx.select().from(products).where(eq(products.storeId, shop.id)).orderBy(asc(products.createdAt)).limit(200);
    return { ...shop, moved: !found.isPrimary, products: items };
  }),
);
export type OpenShop = NonNullable<Awaited<ReturnType<typeof getOpenShop>>>;
