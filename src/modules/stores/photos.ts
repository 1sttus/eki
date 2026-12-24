import { asc, eq, sql } from "drizzle-orm";
import type { Tx } from "@/db/client";
import { productPhotos, products } from "@/db/schema";

export const MAX_PHOTOS = 6;

export const listPhotos = (tx: Tx, productId: string) =>
  tx.select().from(productPhotos).where(eq(productPhotos.productId, productId)).orderBy(asc(productPhotos.sort), asc(productPhotos.id));

/** The first photo is also held on the product, so lists can show it without a second look-up. Call after any change. */
export async function settlePhotos(tx: Tx, productId: string) {
  const photos = await listPhotos(tx, productId);
  for (const [i, p] of photos.entries()) if (p.sort !== i) await tx.update(productPhotos).set({ sort: i }).where(eq(productPhotos.id, p.id));
  await tx.update(products).set({ imageId: photos[0]?.assetId ?? null, updatedAt: sql`now()` }).where(eq(products.id, productId));
  return photos;
}

export async function addPhoto(tx: Tx, storeId: string, productId: string, assetId: string) {
  const id = crypto.randomUUID();
  await tx.insert(productPhotos).values({ id, storeId, productId, assetId, sort: 99 });
  await settlePhotos(tx, productId);
  return id;
}
