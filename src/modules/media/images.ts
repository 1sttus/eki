import sharp from "sharp";
import { and, count, eq, inArray, sql } from "drizzle-orm";
import { asPublic, type Tx } from "@/db/client";
import { assets } from "@/db/schema";
import { dominantColor } from "@/lib/color";
import { MAX_PHOTO_BYTES, PHOTO_TOO_BIG } from "@/lib/shrink";

export class ImageProblem extends Error {}

const MAX_PER_STORE = 1000;
export type ImageKind = "logo" | "product" | "cover" | "cutout";
const longest = { logo: 400, product: 1400, cover: 2000 } as const;

/** Re-encodes an upload from its pixels, which drops location data and anything hidden in the file. */
export async function prepareImage(file: File, kind: "logo" | "product" | "cover") {
  if (file.size > MAX_PHOTO_BYTES) throw new ImageProblem(PHOTO_TOO_BIG);
  const input = Buffer.from(await file.arrayBuffer());
  try {
    const image = sharp(input, { limitInputPixels: 50_000_000, failOn: "error" });
    const { format } = await image.metadata();
    if (!format || !["jpeg", "png", "webp"].includes(format)) throw new ImageProblem("Use a JPG, PNG or WebP photo.");
    const size = longest[kind];
    const { data, info } = await image
      .rotate()
      .resize(size, size, { fit: "inside", withoutEnlargement: true })
      .webp({ quality: 80 })
      .toBuffer({ resolveWithObject: true });
    const color =
      kind === "logo"
        ? dominantColor(await sharp(input).resize(64, 64, { fit: "inside" }).flatten({ background: "#ffffff" }).toColourspace("srgb").raw().toBuffer())
        : null;
    return { bytes: data, mime: "image/webp", width: info.width, height: info.height, color };
  } catch (error) {
    if (error instanceof ImageProblem) throw error;
    throw new ImageProblem("That file could not be read as a photo. Try a different one.");
  }
}

type Prepared = Omit<Awaited<ReturnType<typeof prepareImage>>, "color">;

export async function saveImage(tx: Tx, storeId: string, kind: ImageKind, image: Prepared) {
  const [total] = await tx.select({ n: count() }).from(assets);
  if ((total?.n ?? 0) >= MAX_PER_STORE) throw new ImageProblem("This shop has reached its photo limit. Delete some products first.");
  const id = crypto.randomUUID();
  const { bytes, mime, width, height } = image;
  await tx.insert(assets).values({ id, storeId, kind, bytes, mime, width, height });
  return id;
}

/** Deletes pictures nothing points to any more. Safe to call with ids that are still in use. */
export async function dropUnused(tx: Tx, ids: (string | null | undefined)[]) {
  const wanted = ids.filter((id): id is string => Boolean(id));
  if (!wanted.length) return;
  await tx.delete(assets).where(and(inArray(assets.id, wanted), sql`not exists (select 1 from product_photos f where ${assets.id} in (f.asset_id, f.original_id, f.cutout_id))
    and not exists (select 1 from products p where p.image_id = ${assets.id})
    and not exists (select 1 from store_profiles s where ${assets.id} in (s.logo_id, s.cover_id))`));
}

const columns = { bytes: assets.bytes, mime: assets.mime };
export const readImage = (tx: Tx, id: string) =>
  tx.select(columns).from(assets).where(eq(assets.id, id)).then((r) => r[0] ?? null);
export const readPublicImage = (storeId: string, id: string) =>
  asPublic((tx) => tx.select(columns).from(assets).where(and(eq(assets.storeId, storeId), eq(assets.id, id)))).then((r) => r[0] ?? null);

/** A picture on show in the open shop at this address. One small query, because a page of products asks for many. */
export const readShopImage = (slug: string, id: string) =>
  asPublic(async (tx) => (await tx.execute<{ bytes: Buffer; mime: string; width: number }>(sql`select a.bytes, a.mime, a.width from assets a join store_domains d on d.store_id = a.store_id
    where a.id = ${id} and d.slug = ${slug} and (d.expires_at is null or d.expires_at > now())`)).rows[0] ?? null);
/** A smaller copy for lists of products, so a page of them stays light on mobile data. */
export const smaller = async (image: { bytes: Buffer; mime: string; width: number } | null, width: number) =>
  image && (image.width > width ? { bytes: await sharp(image.bytes).resize({ width }).webp({ quality: 78 }).toBuffer(), mime: "image/webp" } : image);

export const imageResponse = (image: { bytes: Buffer; mime: string } | null, cache: string) =>
  image
    ? new Response(new Uint8Array(image.bytes), {
        headers: { "Content-Type": image.mime, "Cache-Control": cache, "Content-Security-Policy": "default-src 'none'" },
      })
    : new Response("Not found", { status: 404 });
