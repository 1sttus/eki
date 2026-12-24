"use server";
import { and, eq, isNull, sql } from "drizzle-orm";
import { redirect } from "next/navigation";
import { revalidatePath } from "next/cache";
import { z } from "zod";
import { asStore, type Tx } from "@/db/client";
import { assets, products, storeProfiles, stores } from "@/db/schema";
import { parseMoney } from "@/lib/money";
import { requirePerson } from "@/modules/accounts/session";
import { ImageProblem, prepareImage, saveImage } from "@/modules/media/images";
import { isTemplate } from "@/modules/storefront/catalogue";
import * as service from "./service";
import { slugProblem } from "./slug";

export interface FormState {
  error?: string;
  fields?: Record<string, string>;
  values?: Record<string, string>;
  ok?: string;
}

const text = (max: number, tooLong: string) => z.string().trim().max(max, tooLong);
const values = (form: FormData) =>
  Object.fromEntries([...form].filter((e): e is [string, string] => typeof e[1] === "string" && !e[0].startsWith("$")));
const fieldErrors = (error: z.ZodError) => Object.fromEntries(error.issues.map((i) => [String(i.path[0]), i.message]));
const photo = (form: FormData, name: string) => {
  const file = form.get(name);
  return file instanceof File && file.size > 0 ? file : null;
};

/** Turns an expected problem into a message. Anything else is a real fault and is left to surface. */
async function attempt(form: FormData, work: () => Promise<FormState | void>): Promise<FormState> {
  try {
    return (await work()) ?? {};
  } catch (error) {
    if (error instanceof service.StoreProblem || error instanceof ImageProblem) return { error: error.message, values: values(form) };
    throw error;
  }
}

const advance = (tx: Tx, storeId: string, step: number) =>
  tx.update(stores).set({ setupStep: sql`greatest(${stores.setupStep}, ${step})`, updatedAt: sql`now()` }).where(eq(stores.id, storeId));

/** During setup, saving moves on. Once a shop is open, saving returns to its dashboard. */
async function next(storeId: string, step: number): Promise<never> {
  const { store } = await asStore(storeId, service.readStore);
  redirect(store.publishedAt ? `/stores/${storeId}?saved=1` : `/stores/${storeId}/setup/${step}`);
}

export async function startStore(_: FormState, form: FormData): Promise<FormState> {
  const person = await requirePerson();
  let id = "";
  const state = await attempt(form, async () => {
    id = await service.createStore(person.id, { category: String(form.get("category")), country: String(form.get("country")), name: String(form.get("name") ?? "") });
  });
  return id ? redirect(`/stores/${id}/setup/2`) : state;
}

export async function saveCategory(storeId: string, _: FormState, form: FormData): Promise<FormState> {
  const { person } = await service.requireStore(storeId, "store.edit");
  const state = await attempt(form, () =>
    asStore(storeId, async (tx) => {
      const category = (await service.listCategories(tx)).find((c) => c.key === form.get("category"));
      if (!category) throw new service.StoreProblem("Choose what you sell.");
      await tx.update(stores).set({ category: category.key, updatedAt: sql`now()` }).where(eq(stores.id, storeId));
      await service.record(tx, storeId, person.id, "category.set", { category: category.key });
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
  return free ? { ok: true, message: "This address is free." } : { ok: false, message: "That address is taken. Try another." };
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

export async function saveTemplate(storeId: string, _: FormState, form: FormData): Promise<FormState> {
  const { person } = await service.requireStore(storeId, "store.edit");
  const template = String(form.get("template"));
  if (!isTemplate(template)) return { error: "Choose a design." };
  await asStore(storeId, async (tx) => {
    await tx.update(stores).set({ template }).where(eq(stores.id, storeId));
    await advance(tx, storeId, 5);
    await service.record(tx, storeId, person.id, "template.set", { template });
  });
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

const product = z.object({
  name: text(120, "Use 120 characters or fewer.").min(1, "Enter the product's name."),
  description: text(1000, "Use 1,000 characters or fewer.").default(""),
  price: z.string(),
  stock: z.string().trim().regex(/^\d{0,7}$/, "Enter a whole number, or leave it empty."),
});

export async function saveProduct(storeId: string, productId: string | null, _: FormState, form: FormData): Promise<FormState> {
  const { person } = await service.requireStore(storeId, "products.edit");
  const parsed = product.safeParse(values(form));
  if (!parsed.success) return { fields: fieldErrors(parsed.error), values: values(form) };
  const file = photo(form, "photo");
  const state = await attempt(form, async () => {
    const image = file && (await prepareImage(file, "product"));
    return asStore(storeId, async (tx) => {
      const { store, country } = await service.readStore(tx);
      const priceMinor = parseMoney(parsed.data.price, country.currencyDecimals);
      if (priceMinor === null) return { fields: { price: "Enter a price in numbers, like 4500." }, values: values(form) };
      const row = {
        name: parsed.data.name,
        description: parsed.data.description,
        priceMinor,
        stock: parsed.data.stock === "" ? null : Number(parsed.data.stock),
        ...(image ? { imageId: await saveImage(tx, storeId, "product", image) } : {}),
      };
      if (productId) {
        const changed = await tx
          .update(products)
          .set({ ...row, updatedAt: sql`now()` })
          .where(and(eq(products.id, productId), isNull(products.deletedAt)))
          .returning({ id: products.id });
        if (!changed.length) throw new service.StoreProblem("That product no longer exists.");
      } else {
        await tx.insert(products).values({ id: crypto.randomUUID(), storeId, currency: store.currency, ...row });
      }
      await service.record(tx, storeId, person.id, productId ? "product.updated" : "product.added", { name: row.name });
      return { ok: productId ? "Saved" : `Added ${row.name}` };
    });
  });
  if (state.ok) revalidatePath("/", "layout");
  return state;
}

export async function deleteProduct(storeId: string, productId: string) {
  const { person } = await service.requireStore(storeId, "products.edit");
  await asStore(storeId, async (tx) => {
    const [gone] = await tx.update(products).set({ deletedAt: sql`now()` }).where(eq(products.id, productId)).returning({ name: products.name });
    if (gone) await service.record(tx, storeId, person.id, "product.deleted", { name: gone.name });
  });
  revalidatePath("/", "layout");
}

export async function finishProducts(storeId: string) {
  await service.requireStore(storeId, "store.edit");
  await asStore(storeId, (tx) => advance(tx, storeId, 7));
  redirect(`/stores/${storeId}/setup/7`);
}

export async function setPublished(storeId: string, open: boolean): Promise<FormState> {
  const { person } = await service.requireStore(storeId, "store.publish");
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
