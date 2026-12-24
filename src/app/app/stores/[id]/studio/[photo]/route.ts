import { and, count, eq, gt, sql } from "drizzle-orm";
import { asStore } from "@/db/client";
import { auditLog, productPhotos } from "@/db/schema";
import { env } from "@/lib/env";
import { urlFor } from "@/lib/hosts";
import { getPerson } from "@/modules/accounts/session";
import { dropUnused, ImageProblem, imageResponse, readImage, saveImage } from "@/modules/media/images";
import { can } from "@/modules/stores/permissions";
import { memberRole, readStore, record } from "@/modules/stores/service";
import { compose } from "@/modules/studio/compose";
import { CutoutProblem, isScene } from "@/modules/studio/scenes";

export const maxDuration = 60;
const PER_DAY = 60;
const uuid = /^[0-9a-f-]{36}$/;
type Context = { params: Promise<{ id: string; photo: string }> };

async function enter({ params }: Context) {
  const { id, photo } = await params;
  const person = await getPerson();
  if (!person || !uuid.test(id) || !uuid.test(photo)) return null;
  const role = await memberRole(person.id, id);
  return role && can(role, "products.edit") ? { id, photo, person } : null;
}
const problem = (error: string, status: number) => Response.json({ error }, { status });

/** Cuts the product out of a photo. The result is kept, so each photo needs this only once. */
export async function POST(request: Request, context: Context) {
  // Server actions check this themselves. A route handler has to.
  if (request.headers.get("origin") !== urlFor(env.baseDomain, "app", "")) return problem("Not allowed", 403);
  const who = await enter(context);
  if (!who) return problem("Not found", 404);
  const { id, photo, person } = who;
  const start = await asStore(id, async (tx) => {
    const [target] = await tx.select().from(productPhotos).where(eq(productPhotos.id, photo));
    if (!target) return { status: 404 as const };
    if (target.cutoutId) return { status: 200 as const };
    const [used] = await tx.select({ n: count() }).from(auditLog).where(and(eq(auditLog.action, "photo.studio"), gt(auditLog.at, sql`now() - interval '1 day'`)));
    if ((used?.n ?? 0) >= PER_DAY) return { status: 429 as const };
    // Counted before the work starts, so a failed or repeated try still counts.
    await record(tx, id, person.id, "photo.studio", { photo });
    return { status: 0 as const, source: target.originalId ?? target.assetId, image: await readImage(tx, target.originalId ?? target.assetId) };
  });
  if (start.status === 200) return Response.json({ ok: true });
  if (start.status === 429) return problem(`The studio takes ${PER_DAY} new photos a day. Come back tomorrow for more.`, 429);
  if (start.status === 404 || !start.image) return problem("That photo is no longer there.", 404);
  try {
    // Loaded here so that showing a scene does not wait for the model to load.
    const { cutOut } = await import("@/modules/studio/cutout");
    const cutout = await cutOut(start.image.bytes);
    const kept = await asStore(id, async (tx) => {
      const cutoutId = await saveImage(tx, id, "cutout", cutout);
      const changed = await tx.update(productPhotos).set({ cutoutId }).where(and(eq(productPhotos.id, photo), sql`${productPhotos.cutoutId} is null`, sql`${start.source} in (${productPhotos.assetId}, ${productPhotos.originalId})`)).returning({ id: productPhotos.id });
      if (!changed.length) await dropUnused(tx, [cutoutId]);
      const [now] = await tx.select({ cutoutId: productPhotos.cutoutId }).from(productPhotos).where(eq(productPhotos.id, photo));
      return Boolean(now?.cutoutId);
    });
    return kept ? Response.json({ ok: true }) : problem("That photo is no longer there.", 404);
  } catch (error) {
    if (error instanceof CutoutProblem || error instanceof ImageProblem) return problem(error.message, 422);
    console.error("Photo studio failed", error);
    return problem("The studio could not finish this photo. Try again in a minute.", 500);
  }
}

/** The product in one scene. Drawn when asked for and not kept. */
export async function GET(request: Request, context: Context) {
  const who = await enter(context);
  const query = new URL(request.url).searchParams;
  const scene = query.get("scene") ?? "";
  if (!who || !isScene(scene)) return imageResponse(null, "");
  const found = await asStore(who.id, async (tx) => {
    const [target] = await tx.select({ cutoutId: productPhotos.cutoutId }).from(productPhotos).where(eq(productPhotos.id, who.photo));
    const cutout = target?.cutoutId ? await readImage(tx, target.cutoutId) : null;
    return cutout && { cutout, color: (await readStore(tx)).profile.color };
  });
  if (!found) return imageResponse(null, "");
  return imageResponse(await compose(found.cutout.bytes, scene, found.color, query.get("size") === "small" ? 240 : 720), "private, max-age=300");
}
