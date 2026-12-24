import sharp from "sharp";
import { and, count, eq } from "drizzle-orm";
import { asPublic, type Tx } from "@/db/client";
import { assets } from "@/db/schema";
import { dominantColor } from "@/lib/color";

export class ImageProblem extends Error {}

const MAX_BYTES = 5 * 1024 * 1024;
const MAX_PER_STORE = 500;

/** Re-encodes an upload from its pixels, which drops location data and anything hidden in the file. */
export async function prepareImage(file: File, kind: "logo" | "product") {
  if (file.size > MAX_BYTES) throw new ImageProblem("That photo is over 5 MB. Choose a smaller one.");
  const input = Buffer.from(await file.arrayBuffer());
  try {
    const image = sharp(input, { limitInputPixels: 50_000_000, failOn: "error" });
    const { format } = await image.metadata();
    if (!format || !["jpeg", "png", "webp"].includes(format)) throw new ImageProblem("Use a JPG, PNG or WebP photo.");
    const size = kind === "logo" ? 400 : 1200;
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

type Prepared = Awaited<ReturnType<typeof prepareImage>>;

export async function saveImage(tx: Tx, storeId: string, kind: "logo" | "product", image: Prepared) {
  const [total] = await tx.select({ n: count() }).from(assets);
  if ((total?.n ?? 0) >= MAX_PER_STORE) throw new ImageProblem("This shop has reached its photo limit. Delete some products first.");
  const id = crypto.randomUUID();
  const { bytes, mime, width, height } = image;
  await tx.insert(assets).values({ id, storeId, kind, bytes, mime, width, height });
  return id;
}

const columns = { bytes: assets.bytes, mime: assets.mime };
export const readImage = (tx: Tx, id: string) =>
  tx.select(columns).from(assets).where(eq(assets.id, id)).then((r) => r[0] ?? null);
export const readPublicImage = (storeId: string, id: string) =>
  asPublic((tx) => tx.select(columns).from(assets).where(and(eq(assets.storeId, storeId), eq(assets.id, id)))).then((r) => r[0] ?? null);

export const imageResponse = (image: { bytes: Buffer; mime: string } | null, cache: string) =>
  image
    ? new Response(new Uint8Array(image.bytes), {
        headers: { "Content-Type": image.mime, "Cache-Control": cache, "Content-Security-Policy": "default-src 'none'" },
      })
    : new Response("Not found", { status: 404 });
