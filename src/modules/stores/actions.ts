"use server";
import { and, eq, isNull, ne, sql } from "drizzle-orm";
import { redirect } from "next/navigation";
import { revalidatePath } from "next/cache";
import { z } from "zod";
import { asPublic, asStore, type Tx } from "@/db/client";
import { assets, productPhotos, products, storeProfiles, stores } from "@/db/schema";
import { requirePerson } from "@/modules/accounts/session";
import { askForPlace, readListing } from "@/modules/marketplace/listing";
import { dropUnused, ImageProblem, prepareImage, readImage, saveImage } from "@/modules/media/images";
import { listDesigns } from "@/modules/storefront/designs";
import { attempt, fieldErrors, photo, text, values, type FormState } from "./form-state";
import { listKinds, OTHER } from "./kinds";
import { readProductForm, writeProduct } from "./products";
import { addPhoto, listPhotos, MAX_PHOTOS, settlePhotos } from "./photos";
import * as service from "./service";
import { slugProblem } from "./slug";
import { compose } from "@/modules/studio/compose";
import { isScene } from "@/modules/studio/scenes";

export type { FormState };

const advance = (tx: Tx, storeId: string, step: number) =>
  tx.update(stores).set({ setupStep: sql`greatest(${stores.setupStep}, ${step})`, updatedAt: sql`now()` }).where(eq(stores.id, storeId));

/** During setup, saving moves on. Once a shop is open, saving returns to its dashboard. */
async function next(storeId: string, step: number): Promise<never> {
  const { store } = await asStore(storeId, service.readStore);
  redirect(store.publishedAt ? `/stores/${storeId}?saved=1` : `/stores/${storeId}/setup/${step}`);
}

const said = (form: FormData) => ({ sells: String(form.get("sells") ?? ""), trade: String(form.get("trade") ?? ""), style: String(form.get("style") ?? "") });
export async function startStore(_: FormState, form: FormData): Promise<FormState> {
  const person = await requirePerson();
  let id = "";
  const state = await attempt(form, async () => {
    const filed = await asPublic((tx) => service.fileShop(tx, said(form)));
    id = await service.createStore(person.id, { ...filed, country: String(form.get("country")), name: String(form.get("name") ?? "") });
  });
  return id ? redirect(`/stores/${id}/setup/2`) : state;
}

export async function saveCategory(storeId: string, _: FormState, form: FormData): Promise<FormState> {
  const { person } = await service.requireStore(storeId, "store.edit");
  const state = await attempt(form, () =>
    asStore(storeId, async (tx) => {
      const filed = await service.fileShop(tx, said(form));
      await tx.update(stores).set({ ...filed, updatedAt: sql`now()` }).where(eq(stores.id, storeId));
      // What èki filed by the old trade is looked at again.
      await tx.execute(sql`select set_config('eki.refile', 'yes', true)`);
      await tx.update(products).set({ updatedAt: sql`now()` }).where(and(isNull(products.kind), isNull(products.deletedAt)));
      await tx.execute(sql`select set_config('eki.refile', '', true)`);
      await service.record(tx, storeId, person.id, "category.set", { category: filed.category });
    }),
  );
  return state.error ? state : next(storeId, 2);
}

const business = z
  .object({
    name: text(60, "Use 60 characters or fewer.").min(2, "Enter your shop's name."),
    description: text(500, "Use 500 characters or fewer."),
    phone: text(20, "That number is too long.").refine((v) => !v || /^\+?[\d\s()-]{7,20}$/.test(v), "Enter a phone number, like 0803 123 4567."),
    email: z.union([z.literal(""), z.string().trim().toLowerCase().pipe(z.email("Enter an email address, like name@example.com."))]),
    address: text(200, "Use 200 characters or fewer."),
    city: text(60, "Use 60 characters or fewer."),
    region: text(60, "Use 60 characters or fewer."),
  })
  .refine((v) => v.phone || v.email, { path: ["phone"], message: "Add a phone number or an email so customers can reach you." });

export async function saveBusiness(storeId: string, _: FormState, form: FormData): Promise<FormState> {
  const { person } = await service.requireStore(storeId, "store.edit");
  const parsed = business.safeParse(values(form));
  if (!parsed.success) return { fields: fieldErrors(parsed.error), values: values(form) };
  const { name, ...profile } = parsed.data;
  await asStore(storeId, async (tx) => {
    await tx.update(stores).set({ name }).where(eq(stores.id, storeId));
    await tx.update(storeProfiles).set({ ...profile, updatedAt: sql`now()` }).where(eq(storeProfiles.storeId, storeId));
    await advance(tx, storeId, 3);
    await service.record(tx, storeId, person.id, "details.updated");
  });
  return next(storeId, 3);
}

export async function checkAddress(storeId: string, slug: string): Promise<{ ok: boolean; message: string }> {
  await service.requireStore(storeId, "store.edit");
  const problem = slugProblem(String(slug));
  if (problem) return { ok: false, message: problem };
  const free = await asStore(storeId, (tx) => service.slugIsFree(tx, slug, storeId));
  return free ? { ok: true, message: "This address is free." } : { ok: false, message: "That address is already used. Try another." };
}

export async function saveAddress(storeId: string, _: FormState, form: FormData): Promise<FormState> {
  const { person } = await service.requireStore(storeId, "store.edit");
  const state = await attempt(form, () =>
    asStore(storeId, async (tx) => {
      await service.setSlug(tx, storeId, person.id, String(form.get("slug")).trim().toLowerCase());
      await advance(tx, storeId, 4);
    }),
  );
  return state.error ? state : next(storeId, 4);
}

/** A shop may take any published design, or keep the one it has. */
async function offered(tx: Tx, template: string) {
  const { store } = await service.readStore(tx);
  return (await listDesigns(tx, store.template)).some((d) => d.key === template);
}

export async function saveTemplate(storeId: string, _: FormState, form: FormData): Promise<FormState> {
  const { person } = await service.requireStore(storeId, "store.edit");
  const template = String(form.get("template"));
  const chosen = await asStore(storeId, async (tx) => {
    if (!(await offered(tx, template))) return false;
    await tx.update(stores).set({ template }).where(eq(stores.id, storeId));
    await advance(tx, storeId, 5);
    await service.record(tx, storeId, person.id, "template.set", { template });
    return true;
  });
  if (!chosen) return { error: "Choose a design." };
  return next(storeId, 5);
}

/** Uploads a logo and suggests a colour from it. */
export async function uploadLogo(storeId: string, form: FormData): Promise<{ error?: string; logoId?: string; color?: string | null }> {
  const { person } = await service.requireStore(storeId, "store.edit");
  const file = photo(form, "logo");
  if (!file) return { error: "Choose a photo first." };
  try {
    const image = await prepareImage(file, "logo");
    const logoId = await asStore(storeId, async (tx) => {
      const { profile } = await service.readStore(tx);
      const id = await saveImage(tx, storeId, "logo", image);
      await tx.update(storeProfiles).set({ logoId: id }).where(eq(storeProfiles.storeId, storeId));
      if (profile.logoId) await tx.delete(assets).where(eq(assets.id, profile.logoId));
      await service.record(tx, storeId, person.id, "logo.set");
      return id;
    });
    return { logoId, color: image.color };
  } catch (error) {
    if (error instanceof ImageProblem) return { error: error.message };
    throw error;
  }
}

const look = z.object({
  color: z.string().toUpperCase().regex(/^#[0-9A-F]{6}$/, "Choose a colour."),
  headline: text(90, "Use 90 characters or fewer."),
});

export async function saveLook(storeId: string, _: FormState, form: FormData): Promise<FormState> {
  const { person } = await service.requireStore(storeId, "store.edit");
  const parsed = look.safeParse(values(form));
  if (!parsed.success) return { fields: fieldErrors(parsed.error), values: values(form) };
  await asStore(storeId, async (tx) => {
    await tx.update(storeProfiles).set({ ...parsed.data, updatedAt: sql`now()` }).where(eq(storeProfiles.storeId, storeId));
    await advance(tx, storeId, 6);
    await service.record(tx, storeId, person.id, "look.updated");
  });
  return next(storeId, 6);
}

export async function saveProduct(storeId: string, productId: string | null, _: FormState, form: FormData): Promise<FormState> {
  const { person } = await service.requireStore(storeId, "products.edit");
  const file = photo(form, "photo");
  const state = await attempt(form, async () => {
    const image = file && (await prepareImage(file, "product"));
    return asStore(storeId, async (tx): Promise<FormState> => {
      const { store, country } = await service.readStore(tx);
      const read = readProductForm(values(form), country.currencyDecimals);
      if ("fields" in read) return { fields: read.fields, values: values(form) };
      const mine = (await listKinds(tx, "")).filter((g) => g.service === Boolean(read.input.serviceAt)).flatMap((g) => g.kinds);
      if (read.input.kind && !mine.some((k) => k.key === read.input.kind)) return { fields: { kind: "Choose one from the list." }, values: values(form) };
      // Typing the name of a kind that is on the list is the same as choosing it.
      const same = read.input.ownKind && mine.find((k) => k.name.toLowerCase() === read.input.ownKind!.toLowerCase());
      if (same) Object.assign(read.input, { kind: same.key, ownKind: "" });
      const id = await writeProduct(tx, { storeId, personId: person.id, currency: store.currency }, productId, read.input);
      const photoId = image ? await addPhoto(tx, storeId, id, await saveImage(tx, storeId, "product", image)) : undefined;
      await service.record(tx, storeId, person.id, productId ? "product.updated" : "product.added", { name: read.input.name });
      const hours = (read.input.style === "visit" || read.input.style === "shoot") && (await service.usualHours(tx, storeId));
      return { ok: `${productId ? "Saved" : `Added ${read.input.name}.`}${hours ? " People can book it from Monday to Saturday, 09:00 to 18:00. Change your hours in Settings." : ""}`, id, photoId };
    });
  });
  if (state.ok) revalidatePath("/", "layout");
  return state;
}

export async function deleteProduct(storeId: string, productId: string) {
  const { person } = await service.requireStore(storeId, "products.edit");
  await asStore(storeId, async (tx) => {
    const [gone] = await tx.update(products).set({ deletedAt: sql`now()` }).where(eq(products.id, productId)).returning({ name: products.name });
    if (!gone) return;
    const photos = await listPhotos(tx, productId);
    await tx.delete(productPhotos).where(eq(productPhotos.productId, productId));
    await tx.update(products).set({ imageId: null }).where(eq(products.id, productId));
    await dropUnused(tx, photos.flatMap((p) => [p.assetId, p.originalId, p.cutoutId]));
    await service.record(tx, storeId, person.id, "product.deleted", { name: gone.name });
  });
  revalidatePath("/", "layout");
}

export async function uploadPhoto(storeId: string, productId: string, form: FormData): Promise<FormState> {
  const { person } = await service.requireStore(storeId, "products.edit");
  const file = photo(form, "photo");
  if (!file) return { error: "Choose a photo first." };
  const state = await attempt(form, async () => {
    const image = await prepareImage(file, "product");
    return asStore(storeId, async (tx) => {
      const [item] = await tx.select({ name: products.name }).from(products).where(and(eq(products.id, productId), isNull(products.deletedAt))).for("update");
      if (!item) throw new service.StoreProblem("That product no longer exists.");
      if ((await listPhotos(tx, productId)).length >= MAX_PHOTOS) throw new service.StoreProblem(`A product can have up to ${MAX_PHOTOS} photos.`);
      const id = await addPhoto(tx, storeId, productId, await saveImage(tx, storeId, "product", image));
      await service.record(tx, storeId, person.id, "photo.added", { name: item.name });
      return { ok: "Photo added", id };
    });
  });
  revalidatePath("/", "layout");
  return state;
}

/** Puts a photo first, removes it, or goes back from a studio version to the seller's own photo. */
export async function changePhoto(storeId: string, productId: string, photoId: string, change: "first" | "remove" | "original") {
  await service.requireStore(storeId, "products.edit");
  await asStore(storeId, async (tx) => {
    const target = (await listPhotos(tx, productId)).find((p) => p.id === photoId);
    if (!target) return;
    const mine = eq(productPhotos.id, photoId);
    if (change === "first") await tx.update(productPhotos).set({ sort: -1 }).where(mine);
    if (change === "remove") await tx.delete(productPhotos).where(mine);
    if (change === "original" && target.originalId) await tx.update(productPhotos).set({ assetId: target.originalId, originalId: null, scene: null }).where(mine);
    await settlePhotos(tx, productId);
    await dropUnused(tx, [target.assetId, target.originalId, target.cutoutId]);
  });
  revalidatePath("/", "layout");
}

/** Keeps a studio version of a photo. The seller's own photo stays, so they can always go back to it. */
export async function applyScene(storeId: string, productId: string, photoId: string, scene: string): Promise<FormState> {
  const { person } = await service.requireStore(storeId, "products.edit");
  if (!isScene(scene)) return { error: "Choose a background." };
  const found = await asStore(storeId, async (tx) => {
    const target = (await listPhotos(tx, productId)).find((p) => p.id === photoId);
    const cutout = target?.cutoutId ? await readImage(tx, target.cutoutId) : null;
    return cutout && { cutout, color: (await service.readStore(tx)).profile.color };
  });
  if (!found) return { error: "That photo is no longer there. Go back and choose it again." };
  const image = await compose(found.cutout.bytes, scene, found.color);
  const state = await attempt(new FormData(), () => asStore(storeId, async (tx) => {
    const target = (await listPhotos(tx, productId)).find((p) => p.id === photoId);
    if (!target) throw new service.StoreProblem("That photo is no longer there. Go back and choose it again.");
    const assetId = await saveImage(tx, storeId, "product", image);
    await tx.update(productPhotos).set({ assetId, originalId: target.originalId ?? target.assetId, scene }).where(eq(productPhotos.id, photoId));
    await settlePhotos(tx, productId);
    await dropUnused(tx, [target.assetId]);
    await service.record(tx, storeId, person.id, "photo.scene", { scene });
    return { ok: "Saved" };
  }));
  revalidatePath("/", "layout");
  return state;
}

const design = z.object({
  template: z.string().max(30),
  color: look.shape.color,
  headline: look.shape.headline,
  description: business.shape.description,
  announcement: text(90, "Use 90 characters or fewer."),
  delivery: text(400, "Use 400 characters or fewer."),
  returns: text(400, "Use 400 characters or fewer."),
  instagram: z.string().trim().toLowerCase()
    .transform((v) => v.replace(/^(https?:\/\/)?(www\.)?instagram\.com\//, "").replace(/^@/, "").replace(/[/?].*$/, ""))
    .pipe(z.string().regex(/^[a-z0-9._]{0,30}$/, "Enter your Instagram name, like @adafabrics.")),
  coverId: z.union([z.literal("").transform(() => null), z.uuid()]),
});

/** Saves everything in the editor at once. Nothing a visitor sees changes until this runs. */
export async function saveDesign(storeId: string, _: FormState, form: FormData): Promise<FormState> {
  const { person } = await service.requireStore(storeId, "store.edit");
  const parsed = design.safeParse(values(form));
  if (!parsed.success) return { fields: fieldErrors(parsed.error), values: values(form) };
  const { template, ...profile } = parsed.data;
  const state = await attempt(form, () => asStore(storeId, async (tx) => {
    if (!(await offered(tx, template))) throw new service.StoreProblem("That design is no longer in the vault. Choose another.");
    if (profile.coverId) {
      const [cover] = await tx.select({ id: assets.id }).from(assets).where(and(eq(assets.id, profile.coverId), eq(assets.kind, "cover")));
      if (!cover) throw new service.StoreProblem("That store picture is no longer there. Upload it again.");
    }
    await tx.update(stores).set({ template, updatedAt: sql`now()` }).where(eq(stores.id, storeId));
    await tx.update(storeProfiles).set({ ...profile, updatedAt: sql`now()` }).where(eq(storeProfiles.storeId, storeId));
    // Covers that were tried and not kept.
    await tx.delete(assets).where(and(eq(assets.kind, "cover"), profile.coverId ? ne(assets.id, profile.coverId) : undefined));
    await service.record(tx, storeId, person.id, "design.updated", { template });
    return { ok: "Saved" };
  }));
  revalidatePath("/", "layout");
  return state;
}

/** Puts one picture at the front of the shop, in place of any before it. */
export async function setStorePicture(storeId: string, form: FormData): Promise<{ error?: string; id?: string }> {
  const { person } = await service.requireStore(storeId, "store.edit");
  const file = photo(form, "cover");
  if (!file) return { error: "Choose a photo first." };
  try {
    const image = await prepareImage(file, "cover");
    const id = await asStore(storeId, async (tx) => {
      const id = await saveImage(tx, storeId, "cover", image);
      await tx.update(storeProfiles).set({ coverId: id, updatedAt: sql`now()` }).where(eq(storeProfiles.storeId, storeId));
      await tx.delete(assets).where(and(eq(assets.kind, "cover"), ne(assets.id, id)));
      await service.record(tx, storeId, person.id, "picture.set");
      return id;
    });
    revalidatePath("/", "layout");
    return { id };
  } catch (error) {
    if (error instanceof ImageProblem) return { error: error.message };
    throw error;
  }
}

/** Goes back to the default picture. */
export async function removeStorePicture(storeId: string): Promise<{ error?: string; id?: string }> {
  const { person } = await service.requireStore(storeId, "store.edit");
  await asStore(storeId, async (tx) => {
    await tx.update(storeProfiles).set({ coverId: null, updatedAt: sql`now()` }).where(eq(storeProfiles.storeId, storeId));
    await tx.delete(assets).where(eq(assets.kind, "cover"));
    await service.record(tx, storeId, person.id, "picture.removed");
  });
  revalidatePath("/", "layout");
  return {};
}

export async function uploadCover(storeId: string, form: FormData): Promise<{ error?: string; id?: string }> {
  await service.requireStore(storeId, "store.edit");
  const file = photo(form, "cover");
  if (!file) return { error: "Choose a photo first." };
  try {
    const image = await prepareImage(file, "cover");
    return { id: await asStore(storeId, (tx) => saveImage(tx, storeId, "cover", image)) };
  } catch (error) {
    if (error instanceof ImageProblem) return { error: error.message };
    throw error;
  }
}

export async function finishProducts(storeId: string) {
  await service.requireStore(storeId, "store.edit");
  await asStore(storeId, (tx) => advance(tx, storeId, 7));
  redirect(`/stores/${storeId}/setup/7`);
}

/** Asks èki to put an open shop's products on the market. */
export async function askForMarket(storeId: string, _: FormState): Promise<FormState> {
  const { person } = await service.requireStore(storeId, "store.publish");
  const problem = await asStore(storeId, async (tx) => {
    const { store } = await service.readStore(tx);
    if (!store.publishedAt || store.suspendedAt) return "Open your shop first.";
    if (!["none", "ended", "refused"].includes((await readListing(tx)).place)) return "èki already has your request.";
    if (!(await service.listProducts(tx)).some((p) => !p.hidden)) return "Add a product first, so èki has something to look at.";
    await askForPlace(tx, storeId);
    await service.record(tx, storeId, person.id, "market.asked");
    return null;
  });
  if (problem) return { error: problem };
  revalidatePath("/", "layout");
  return { ok: "èki has your request." };
}

export async function setPublished(storeId: string, open: boolean): Promise<FormState> {
  const { person } = await service.requireStore(storeId, open ? "store.publish" : "store.close");
  const missing = await asStore(storeId, async (tx) => {
    const current = await service.readStore(tx);
    const gaps = open ? service.missingForPublish(current) : [];
    if (gaps.length) return gaps;
    await tx.update(stores).set({ publishedAt: open ? sql`now()` : null }).where(eq(stores.id, storeId));
    await service.record(tx, storeId, person.id, open ? "store.published" : "store.closed");
    return [];
  });
  if (missing.length) return { error: missing.map((m) => m.text).join(". ") + "." };
  redirect(`/stores/${storeId}${open ? "?opened=1" : ""}`);
}
