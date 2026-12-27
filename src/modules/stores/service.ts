import { and, asc, count, eq, isNull, sql } from "drizzle-orm";
import { notFound } from "next/navigation";
import { cache } from "react";
import { asPerson, asStore, type Tx } from "@/db/client";
import { auditLog, categories, countries, kinds, products, productVariants, storeDomains, storeMembers, storeProfiles, stores } from "@/db/schema";
import { OTHER, ownName, SERVICES } from "./kinds";
import { sameTrade, tradesFor, type Known, type ShopStyle } from "./trades";
import { requirePerson } from "@/modules/accounts/session";
import { withVariants } from "@/modules/storefront/service";
import { can, type Permission } from "./permissions";
import { slugProblem } from "./slug";

export const MAX_STORES_PER_PERSON = 5;
const REDIRECT_DAYS = 90;
const MAX_OLD_ADDRESSES = 3;

const isId = (value: string) => /^[0-9a-f]{8}(-[0-9a-f]{4}){3}-[0-9a-f]{12}$/i.test(value);

/**
 * The gate for every shop page and action. Looks the membership up in the database each time,
 * and answers "not found" to outsiders so they cannot learn which shops exist.
 */
export const requireStore = cache(async (storeId: string, permission: Permission) => {
  const person = await requirePerson();
  if (!isId(storeId)) notFound();
  const role = await memberRole(person.id, storeId);
  if (!role || !can(role, permission)) notFound();
  return { person, role, storeId };
});

export const memberRole = (personId: string, storeId: string) =>
  asPerson(personId, async (tx) => {
    const [row] = await tx.select({ role: storeMembers.role }).from(storeMembers).where(eq(storeMembers.storeId, storeId));
    return row?.role ?? null;
  });

export const listMyStores = (personId: string) =>
  asPerson(personId, (tx) =>
    tx
      .select({
        id: stores.id, name: stores.name, setupStep: stores.setupStep, publishedAt: stores.publishedAt,
        suspendedAt: stores.suspendedAt, color: storeProfiles.color, slug: storeDomains.slug, role: storeMembers.role, demo: stores.demo,
      })
      .from(stores)
      .innerJoin(storeMembers, eq(storeMembers.storeId, stores.id))
      .innerJoin(storeProfiles, eq(storeProfiles.storeId, stores.id))
      .leftJoin(storeDomains, and(eq(storeDomains.storeId, stores.id), storeDomains.isPrimary))
      .orderBy(asc(stores.createdAt)),
  );

/** Read inside asStore(), so there is only ever one shop to find. */
export async function readStore(tx: Tx) {
  const [row] = await tx
    .select({ store: stores, profile: storeProfiles, slug: storeDomains.slug, country: countries })
    .from(stores)
    .innerJoin(storeProfiles, eq(storeProfiles.storeId, stores.id))
    .innerJoin(countries, eq(countries.code, stores.country))
    .leftJoin(storeDomains, and(eq(storeDomains.storeId, stores.id), storeDomains.isPrimary));
  if (!row) notFound();
  return row;
}

export const listCategories = (tx: Tx) => tx.select().from(categories).where(eq(categories.active, true)).orderBy(asc(categories.sort));
export const listCountries = (tx: Tx) => tx.select().from(countries).where(eq(countries.active, true)).orderBy(asc(countries.name));

export const record = (tx: Tx, storeId: string, actorId: string, action: string, details: Record<string, unknown> = {}) =>
  tx.insert(auditLog).values({ storeId, actorId, actorKind: "store", action, details });

export class StoreProblem extends Error {}

/** What the owner calls a trade that is not on the list. */
export function readTrade(text: string, service = false) {
  const read = ownName.safeParse(text);
  if (!read.success) throw new StoreProblem(`Say what you ${service ? "do" : "sell"}. ${read.error.issues[0]!.message}`);
  return read.data;
}

/** Someone cannot book a shop that has not said when it works. This writes a usual week down for the seller to check. */
export async function usualHours(tx: Tx, storeId: string) {
  const changed = await tx.update(storeProfiles).set({ hours: [...Array.from({ length: 6 }, () => ["09:00", "18:00"] as [string, string]), null] }).where(and(eq(storeProfiles.storeId, storeId), isNull(storeProfiles.hours)));
  return Boolean(changed.rowCount);
}

export interface Filed { category: string; mainKind: string | null; ownTrade: string; mainStyle: ShopStyle | null }
export async function readKnown(tx: Tx): Promise<Known> {
  return { categories: (await listCategories(tx)).map((c) => ({ key: c.key, name: c.name })), kinds: await tx.select({ key: kinds.key, name: kinds.name, department: kinds.department, words: sql<string[]>`words` }).from(kinds).orderBy(kinds.sort) };
}
/** Files a shop under what its owner typed: a place on èki's list when it is there, and a category of its own when it is not. */
export async function fileShop(tx: Tx, said: { sells: string; trade: string; style: string }): Promise<Filed> {
  if (said.sells !== "goods" && said.sells !== "service") throw new StoreProblem("Choose whether you sell goods or offer a service.");
  const service = said.sells === "service";
  const mainStyle = service ? (["visit", "project", "shoot", "day"] as const).find((s) => s === said.style) : null;
  if (mainStyle === undefined) throw new StoreProblem("Choose how customers get your service.");
  const same = sameTrade(tradesFor(await readKnown(tx), said.sells), said.trade);
  return { category: same?.category ?? (service ? SERVICES : OTHER), mainKind: same?.kind ?? null, ownTrade: same?.category ? "" : same ? same.name : readTrade(said.trade, service), mainStyle };
}

export async function createStore(personId: string, input: { category: string; country: string; name: string; ownTrade?: string; mainKind?: string | null; mainStyle?: ShopStyle | null }) {
  const id = crypto.randomUUID();
  const owned = await asPerson(personId, (tx) => tx.select({ n: count() }).from(storeMembers).innerJoin(stores, eq(stores.id, storeMembers.storeId)).where(and(eq(storeMembers.role, "owner"), eq(stores.demo, false))));
  if ((owned[0]?.n ?? 0) >= MAX_STORES_PER_PERSON) throw new StoreProblem(`One account can own up to ${MAX_STORES_PER_PERSON} shops.`);
  await asStore(id, async (tx) => {
    const category = (await listCategories(tx)).find((c) => c.key === input.category);
    const country = (await listCountries(tx)).find((c) => c.code === input.country);
    if (!category || !country) throw new StoreProblem("Choose what you sell and where your shop is.");
    const ownTrade = category.key === OTHER || input.ownTrade ? readTrade(input.ownTrade ?? "") : "";
    // Plain SQL because the role may only write these columns.
    await tx.execute(sql`insert into stores (id, name, category, own_trade, main_kind, main_style, country, currency, template, created_by)
      values (${id}, ${input.name.trim().slice(0, 60)}, ${category.key}, ${ownTrade}, ${input.mainKind ?? null}, ${input.mainStyle ?? null}, ${country.code}, ${country.currency}, ${category.suggestedTemplate}, ${personId})`);
    await tx.execute(sql`insert into store_profiles (store_id) values (${id})`);
    await tx.execute(sql`insert into store_settings (store_id) values (${id})`);
    await tx.insert(storeMembers).values({ storeId: id, userId: personId, role: "owner" });
    await record(tx, id, personId, "store.created", { category: category.key, country: country.code });
  });
  return id;
}

export const slugIsFree = async (tx: Tx, slug: string, storeId: string) => {
  const result = await tx.execute<{ free: boolean }>(sql`select slug_available(${slug}, ${storeId}) as free`);
  return result.rows[0]!.free;
};

/** Claims an address. A shop that has already opened keeps its old one as a redirect for 90 days. */
export async function setSlug(tx: Tx, storeId: string, personId: string, slug: string) {
  const problem = slugProblem(slug);
  if (problem) throw new StoreProblem(problem);
  const { store } = await readStore(tx);
  const held = await tx.select().from(storeDomains);
  const current = held.find((d) => d.isPrimary);
  if (current?.slug === slug) return;
  await tx.execute(sql`select release_expired_slug(${slug})`);
  if (!(await slugIsFree(tx, slug, storeId))) throw new StoreProblem("That address is already used. Try another.");
  if (current && store.publishedAt) {
    if (held.length > MAX_OLD_ADDRESSES) throw new StoreProblem("You have changed address several times recently. Wait for an old one to expire.");
    await tx
      .update(storeDomains)
      .set({ isPrimary: false, expiresAt: sql`now() + make_interval(days => ${REDIRECT_DAYS})` })
      .where(eq(storeDomains.id, current.id));
  } else if (current) {
    await tx.delete(storeDomains).where(eq(storeDomains.id, current.id));
  }
  const returning = held.find((d) => d.slug === slug);
  try {
    if (returning) await tx.update(storeDomains).set({ isPrimary: true, expiresAt: null }).where(eq(storeDomains.id, returning.id));
    else await tx.insert(storeDomains).values({ storeId, slug, isPrimary: true });
  } catch (error) {
    // Two people can pass the check at the same moment. The unique index lets only one through.
    if ((error as { cause?: { code?: string } }).cause?.code === "23505") throw new StoreProblem("That address is already used. Try another.");
    throw error;
  }
  await record(tx, storeId, personId, "address.set", { from: current?.slug ?? null, to: slug });
}

/** What still stops a shop from opening. Empty means it can be published. */
export function missingForPublish({ store, profile, slug }: Awaited<ReturnType<typeof readStore>>) {
  const missing: { text: string; step: number }[] = [];
  if (!store.name) missing.push({ text: "Give your shop a name", step: 2 });
  if (!profile.phone && !profile.email) missing.push({ text: "Add a phone number or email customers can use", step: 2 });
  if (!slug) missing.push({ text: "Choose your shop's address", step: 3 });
  return missing;
}

export async function listProducts(tx: Tx) {
  const items = await tx.select().from(products).where(isNull(products.deletedAt)).orderBy(asc(products.createdAt)).limit(1000);
  return withVariants(items, await tx.select().from(productVariants).where(isNull(productVariants.removedAt)).orderBy(asc(productVariants.sort)));
}
