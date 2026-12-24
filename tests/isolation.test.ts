// Attacks on tenant isolation, run through the app's own database access against real PostgreSQL.
import { eq, sql } from "drizzle-orm";
import pg from "pg";
import { afterAll, beforeAll, describe, expect, test } from "vitest";
import { asAdmin, asPerson, asPublic, asStore, asAuth, type Tx } from "@/db/client";
import { assets, auditLog, productPhotos, products, storeDomains, storeMembers, storeProfiles, stores, users } from "@/db/schema";
import { createStore, listMyStores, memberRole, setSlug, slugIsFree } from "@/modules/stores/service";

const owner = new pg.Pool({ connectionString: process.env.DATABASE_URL });
const tag = crypto.randomUUID().slice(0, 8);
let a: { person: string; store: string };
let b: { person: string; store: string };
const productB = crypto.randomUUID();
const assetB = crypto.randomUUID();
const photoB = crypto.randomUUID();
/** The seller's own photo and the cut-out, kept behind a studio version. Neither is for visitors. */
const behind = { original: crypto.randomUUID(), cutout: crypto.randomUUID() };

const refused = async (work: Promise<unknown>, reason: RegExp) => {
  const error = await work.then(() => null, (e: Error) => e);
  expect(error, "the database allowed it").not.toBeNull();
  expect(String((error!.cause as Error | undefined)?.message ?? error!.message)).toMatch(reason);
};
const person = async (name: string) =>
  (await owner.query(`insert into accounts."user" (name, email) values ($1, $2) returning id`, [name, `${name}-${tag}@example.com`])).rows[0].id as string;

beforeAll(async () => {
  const [pa, pb] = [await person("ada"), await person("bayo")];
  a = { person: pa, store: await createStore(pa, { category: "fashion", country: "NG", name: "Ada" }) };
  b = { person: pb, store: await createStore(pb, { category: "food", country: "NG", name: "Bayo" }) };
  await asStore(b.store, async (tx) => {
    await tx.insert(assets).values({ id: assetB, storeId: b.store, kind: "product", mime: "image/webp", width: 1, height: 1, bytes: Buffer.from("x") });
    await tx.insert(products).values({ id: productB, storeId: b.store, name: "Secret stew", description: "", priceMinor: 100, currency: "NGN" });
    for (const [id, kind] of [[behind.original, "product"], [behind.cutout, "cutout"]] as const)
      await tx.insert(assets).values({ id, storeId: b.store, kind, mime: "image/webp", width: 1, height: 1, bytes: Buffer.from("y") });
    await tx.insert(productPhotos).values({ id: photoB, storeId: b.store, productId: productB, assetId: assetB, originalId: behind.original, cutoutId: behind.cutout, scene: "tint" });
    await setSlug(tx, b.store, b.person, `bayo-${tag}`);
  });
});
afterAll(() => owner.end());

const tenantTables = { stores, storeProfiles, storeDomains, storeMembers, assets, products, productPhotos, auditLog };

describe("one shop against another", () => {
  test.each(Object.entries(tenantTables))("reads only its own %s", async (_, table) => {
    const ids = (rows: Record<string, unknown>[]) => new Set(rows.map((r) => r.storeId ?? r.id));
    expect([...ids(await asStore(b.store, (tx) => tx.select().from(table)))]).toEqual([b.store]);
    const seen = [...ids(await asStore(a.store, (tx) => tx.select().from(table)))];
    expect(seen.filter((id) => id !== a.store)).toEqual([]);
  });
  test("asking for another shop's row by id finds nothing", async () => {
    expect(await asStore(a.store, (tx) => tx.select().from(products).where(eq(products.id, productB)))).toEqual([]);
    expect(await asStore(a.store, (tx) => tx.select().from(stores).where(eq(stores.id, b.store)))).toEqual([]);
  });
  test("changing or deleting another shop's rows touches nothing", async () => {
    const change = await asStore(a.store, (tx) => tx.update(products).set({ priceMinor: 1 }).where(eq(products.id, productB)));
    const remove = await asStore(a.store, (tx) => tx.delete(assets).where(eq(assets.id, assetB)));
    const rename = await asStore(a.store, (tx) => tx.update(stores).set({ name: "Mine" }).where(eq(stores.id, b.store)));
    expect([change.rowCount, remove.rowCount, rename.rowCount]).toEqual([0, 0, 0]);
  });
  test("adding a row to another shop is refused", () =>
    refused(asStore(a.store, (tx) => tx.insert(products).values({ id: crypto.randomUUID(), storeId: b.store, name: "x", description: "", priceMinor: 1, currency: "NGN" })), /row-level security/));
  test("joining another shop's team is refused", () =>
    refused(asStore(a.store, (tx) => tx.insert(storeMembers).values({ storeId: b.store, userId: a.person, role: "administrator" })), /row-level security/));
  test("moving a row to another shop is refused", () =>
    refused(asStore(a.store, (tx) => tx.update(storeProfiles).set({ storeId: b.store })), /row-level security/));
  test("using another shop's photo is refused", () =>
    refused(asStore(a.store, (tx) => tx.insert(products).values({ id: crypto.randomUUID(), storeId: a.store, name: "x", description: "", priceMinor: 1, currency: "NGN", imageId: assetB })), /foreign key/));
  test("writing in another shop's activity log is refused", () =>
    refused(asStore(a.store, (tx) => tx.insert(auditLog).values({ storeId: b.store, actorKind: "store", action: "x", details: {} })), /row-level security/));
  test("taking another shop's address is refused", async () => {
    await expect(asStore(a.store, (tx) => setSlug(tx, a.store, a.person, `bayo-${tag}`))).rejects.toThrow(/taken/);
    await refused(asStore(a.store, (tx) => tx.insert(storeDomains).values({ storeId: a.store, slug: "admin", isPrimary: true })), /reserved/);
  });
  test.each(["clerk", "accounts", "clkmail"])("the sign-in service's address %s is refused", (slug) =>
    refused(asStore(a.store, (tx) => tx.insert(storeDomains).values({ storeId: a.store, slug, isPrimary: true })), /reserved/));
  test("two shops claiming one address at the same moment: one wins", async () => {
    const slug = `race-${tag}`;
    const results = await Promise.allSettled([a, b].map((s) => asStore(s.store, (tx) => setSlug(tx, s.store, s.person, slug))));
    expect(results.map((r) => r.status).sort()).toEqual(["fulfilled", "rejected"]);
  });
});

describe("no way around it", () => {
  test("without a shop chosen, nothing is visible", async () => {
    await expect(asAuth((db) => db.query("select * from public.products"))).rejects.toThrow(/permission denied/);
    expect(await asStore("", (tx) => tx.select().from(products))).toEqual([]);
  });
  test("the shop choice does not leak to the next request", async () => {
    for (let i = 0; i < 25; i++) {
      const [seenA, seenB] = await Promise.all([a, b].map((s) => asStore(s.store, (tx) => tx.select({ id: stores.id }).from(stores))));
      expect([seenA, seenB]).toEqual([[{ id: a.store }], [{ id: b.store }]]);
    }
  });
  test("the app's own login can read nothing until it takes a role", async () => {
    const url = new URL(process.env.DATABASE_URL!);
    url.username = "eki_app";
    url.password = process.env.APP_DB_PASSWORD!;
    const raw = new pg.Client({ connectionString: url.toString() });
    await raw.connect();
    try {
      for (const table of ["stores", "products", "store_members", 'accounts."user"', "accounts.two_step"])
        await expect(raw.query(`select * from ${table}`)).rejects.toThrow(/permission denied/);
    } finally {
      await raw.end();
    }
  });
  test.each(["two_step", "two_step_pass"])("shop and admin roles cannot read accounts.%s", async (table) => {
    const read = (tx: Tx) => tx.execute(sql`select * from accounts.${sql.identifier(table)}`);
    await refused(asStore(a.store, read), /permission denied/);
    await refused(asAdmin(read), /permission denied/);
    await refused(asPublic(read), /permission denied/);
  });
  test("the sign-in role does not leak to the next request", async () => {
    for (let i = 0; i < 25; i++) {
      const [who, seen] = await Promise.all([
        asAuth((db) => db.query("select current_user as role")),
        asPublic((tx) => tx.execute(sql`select current_user as role, current_setting('search_path') as path`)),
      ]);
      expect(who.rows[0].role).toBe("eki_auth");
      expect(seen.rows[0]).toMatchObject({ role: "eki_public" });
      expect(seen.rows[0]!.path).not.toBe("accounts");
    }
  });
  test("every table in the public schema has row-level security", async () => {
    const { rows } = await owner.query("select relname from pg_class where relkind = 'r' and relnamespace = 'public'::regnamespace and not relrowsecurity");
    expect(rows).toEqual([]);
  });
  test("every table in the public schema that belongs to a shop has forced row-level security", async () => {
    const { rows } = await owner.query(`select c.relname from pg_class c join pg_attribute t on t.attrelid = c.oid and t.attname = 'store_id'
      where c.relkind = 'r' and c.relnamespace = 'public'::regnamespace and not (c.relrowsecurity and c.relforcerowsecurity)`);
    expect(rows).toEqual([]);
  });
});

describe("people, visitors and administrators", () => {
  test("a person sees only shops they belong to", async () => {
    expect((await listMyStores(a.person)).map((s) => s.id)).toEqual([a.store]);
    expect(await memberRole(a.person, b.store)).toBeNull();
    expect(await memberRole(b.person, b.store)).toBe("owner");
  });
  test("a person cannot make themselves an administrator", () =>
    refused(asPerson(a.person, (tx) => tx.execute(sql`insert into platform_admins (user_id) values (${a.person})`)), /permission denied/));
  test("visitors cannot see an unopened shop or private columns", async () => {
    const find = () => asPublic((tx) => tx.select({ id: products.id }).from(products).where(eq(products.id, productB)));
    expect(await find()).toEqual([]);
    await asStore(b.store, (tx) => tx.update(stores).set({ publishedAt: sql`now()` }));
    expect(await find()).toHaveLength(1);
    await refused(asPublic((tx) => tx.select({ x: stores.createdBy }).from(stores)), /permission denied/);
    await refused(asPublic((tx) => tx.select().from(storeMembers)), /permission denied/);
    await refused(asPublic((tx) => tx.update(products).set({ priceMinor: 0 })), /permission denied/);
  });
  test("visitors get the pictures on show, and not the ones behind them", async () => {
    const seen = await asPublic((tx) => tx.select({ id: assets.id }).from(assets).where(eq(assets.storeId, b.store)));
    expect(seen.map((r) => r.id)).toEqual([assetB]);
    await refused(asPublic((tx) => tx.select({ x: productPhotos.originalId }).from(productPhotos)), /permission denied/);
    await asStore(b.store, (tx) => tx.update(products).set({ deletedAt: sql`now()` }).where(eq(products.id, productB)));
    expect(await asPublic((tx) => tx.select({ id: assets.id }).from(assets).where(eq(assets.storeId, b.store)))).toEqual([]);
    await asStore(b.store, (tx) => tx.update(products).set({ deletedAt: null }).where(eq(products.id, productB)));
  });
  test("one shop cannot attach another shop's picture or product", async () => {
    const mine = crypto.randomUUID();
    await asStore(a.store, (tx) => tx.insert(products).values({ id: mine, storeId: a.store, name: "Gown", description: "", priceMinor: 100, currency: "NGN" }));
    await refused(asStore(a.store, (tx) => tx.insert(productPhotos).values({ id: crypto.randomUUID(), storeId: a.store, productId: mine, assetId: assetB })), /foreign key/);
    await refused(asStore(a.store, (tx) => tx.update(storeProfiles).set({ coverId: assetB })), /foreign key/);
    expect((await asStore(a.store, (tx) => tx.delete(productPhotos).where(eq(productPhotos.id, photoB)))).rowCount).toBe(0);
  });
  test("a suspended shop disappears and cannot lift its own suspension", async () => {
    await asAdmin((tx) => tx.update(stores).set({ suspendedAt: sql`now()`, suspendedReason: "test" }).where(eq(stores.id, b.store)));
    expect(await asPublic((tx) => tx.select({ id: products.id }).from(products).where(eq(products.id, productB)))).toEqual([]);
    await refused(asStore(b.store, (tx) => tx.update(stores).set({ suspendedAt: null })), /permission denied/);
  });
  test("administrators read people but change nothing about them", async () => {
    expect(await asAdmin((tx) => tx.select().from(users).where(eq(users.id, a.person)))).toHaveLength(1);
    await refused(asAdmin((tx) => tx.update(users).set({ email: "x" })), /permission denied/);
    await refused(asAdmin((tx) => tx.update(products).set({ priceMinor: 0 })), /permission denied/);
  });
  test("no one can rewrite the activity log", async () => {
    for (const as of [asAdmin, <T>(w: (tx: Tx) => Promise<T>) => asStore(a.store, w)]) {
      await refused(as((tx) => tx.delete(auditLog)), /permission denied/);
      await refused(as((tx) => tx.update(auditLog).set({ action: "x" })), /permission denied/);
    }
  });
  test("an old address redirects for 90 days and stays held", async () => {
    await asAdmin((tx) => tx.update(stores).set({ suspendedAt: null }).where(eq(stores.id, b.store)));
    const held = (await asStore(b.store, (tx) => tx.select().from(storeDomains))).find((d) => d.isPrimary)!.slug;
    await asStore(b.store, (tx) => setSlug(tx, b.store, b.person, `moved-${tag}`));
    expect(await asStore(a.store, (tx) => slugIsFree(tx, held, a.store))).toBe(false);
    await owner.query("update store_domains set expires_at = now() - interval '1 minute' where slug = $1", [held]);
    await asStore(a.store, (tx) => setSlug(tx, a.store, a.person, held));
    expect((await listMyStores(a.person))[0]!.slug).toBe(held);
  });
});
