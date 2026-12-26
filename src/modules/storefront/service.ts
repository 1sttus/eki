import { and, asc, eq, getTableColumns, gt, isNull, or, sql } from "drizzle-orm";
import { cache } from "react";
import { asPublic } from "@/db/client";
import { countries, designs, kinds, productPhotos, products, productVariants, storeDomains, storeProfiles, stores } from "@/db/schema";
import { readStyle } from "./catalogue";
import { layoutOf } from "./designs";
import { findProduct, type Product, type View } from "./parts";

export function withVariants<P extends { id: string }, V extends { productId: string }>(items: P[], variants: V[]) {
  const byProduct = Map.groupBy(variants, (v) => v.productId);
  return items.map((p) => ({ ...p, variants: byProduct.get(p.id) ?? [] }));
}

/** Goods the seller left out of any section are grouped by what they are, so every shop can be browsed. */
export const inSections = <P extends { section: string; shownKind: string | null; ownKind: string }>(items: P[], names: { key: string; name: string }[]) =>
  items.map((p) => (p.section ? p : { ...p, section: names.find((k) => k.key === p.shownKind)?.name ?? p.ownKind }));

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
        id: stores.id, name: stores.name, category: stores.category, layout: designs.layout, style: designs.style, currency: stores.currency, demo: stores.demo, publishedAt: stores.publishedAt,
        profile: getTableColumns(storeProfiles), country: getTableColumns(countries), slug: storeDomains.slug,
      })
      .from(stores)
      .innerJoin(storeProfiles, eq(storeProfiles.storeId, stores.id))
      .innerJoin(countries, eq(countries.code, stores.country))
      .innerJoin(designs, eq(designs.key, stores.template))
      .innerJoin(storeDomains, and(eq(storeDomains.storeId, stores.id), storeDomains.isPrimary))
      .where(eq(stores.id, found.storeId));
    if (!shop) return null;
    const items = await tx.select().from(products).where(eq(products.storeId, shop.id)).orderBy(asc(products.createdAt)).limit(200);
    const variants = await tx.select().from(productVariants).where(eq(productVariants.storeId, shop.id)).orderBy(asc(productVariants.sort));
    return { ...shop, layout: layoutOf(shop.layout), style: readStyle(shop.style), moved: !found.isPrimary, products: inSections(withVariants(items, variants), await tx.select().from(kinds)) };
  }),
);
export type OpenShop = NonNullable<Awaited<ReturnType<typeof getOpenShop>>>;

export const publicPhotos = (storeId: string, productId: string) =>
  asPublic((tx) => tx.select({ id: productPhotos.assetId }).from(productPhotos).where(and(eq(productPhotos.storeId, storeId), eq(productPhotos.productId, productId))).orderBy(asc(productPhotos.sort)))
    .then((rows) => rows.map((r) => r.id));

export type Query = Record<string, string | string[] | undefined>;
const one = (value: string | string[] | undefined, max = 60) => (typeof value === "string" ? value.trim().slice(0, max) : "");

/** Which page a path asks for. Null when there is no such page or product. */
export async function readView(path: string[], query: Query, items: Product[], photos: (id: string) => Promise<string[]>): Promise<View | null> {
  if (!path.length) return { kind: "home" };
  if (path.length === 1 && path[0] === "shop") return { kind: "list", q: one(query.q), section: one(query.section), sort: one(query.sort) };
  const product = path.length === 2 && path[0] === "products" ? findProduct(items, path[1]!) : undefined;
  return product ? { kind: "product", product, photos: await photos(product.id) } : null;
}
