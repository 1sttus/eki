// Attacks on tenant isolation, run through the app's own database access against real PostgreSQL.
import { eq, sql } from "drizzle-orm";
import pg from "pg";
import { afterAll, beforeAll, describe, expect, test } from "vitest";
import { asAdmin, asCheckout, asPerson, asPublic, asStore, asAuth, type Tx } from "@/db/client";
import { deliveryJobs, assets, auditLog, customers, daysOff, deliveryAreas, discounts, notices, orderEvents, orderFiles, orderLines, orderMessages, orders, mails, payments, productPhotos, products, productVariants, refundRequests, refunds, stockMoves, storeInvites, storeSettings, storeDomains, storeMembers, storeProfiles, stores, users } from "@/db/schema";
import { askRefund, placeOrder } from "@/modules/orders/checkout";
import { confirmMoney, writeRefund } from "@/modules/orders/manage";
import { invite } from "@/modules/stores/team";
import { createStore, listMyStores, memberRole, setSlug, slugIsFree } from "@/modules/stores/service";

const owner = new pg.Pool({ connectionString: process.env.DATABASE_URL });
const tag = crypto.randomUUID().slice(0, 8);
let a: { person: string; store: string };
let b: { person: string; store: string };
const productB = crypto.randomUUID();
const sizedB = crypto.randomUUID();
let orderB: { key: string; id: string };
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
    await tx.insert(products).values({ id: sizedB, storeId: b.store, name: "Secret soup", description: "", priceMinor: 100, currency: "NGN", options: ["Size"] });
    await tx.insert(productVariants).values({ id: crypto.randomUUID(), storeId: b.store, productId: sizedB, choices: ["Big"], stock: 5 });
    await tx.insert(deliveryAreas).values({ id: crypto.randomUUID(), storeId: b.store, name: "Ikeja", feeMinor: 0 });
    await tx.insert(discounts).values({ id: crypto.randomUUID(), storeId: b.store, code: "SECRET", kind: "percent", value: 10 });
    await tx.update(products).set({ stock: 9 }).where(eq(products.id, productB));
    await tx.update(storeSettings).set({ pickup: true, payTransfer: true, bankName: "Test Bank", bankAccountNumber: "0123456789", bankAccountName: "Bayo" });
    await tx.update(stores).set({ publishedAt: sql`now()` });
  });
  // One paid and partly refunded order, so every table has something in it to steal.
  const placed = await placeOrder({ storeId: b.store, buyerId: a.person, attempt: crypto.randomUUID(), wanted: [{ product: productB, variant: null, quantity: 1 }], method: "transfer", pickup: true, area: null, address: "", name: "Private Person", phone: "08031234567", email: "", note: "", code: "", expectedMinor: 100, visitor: null });
  orderB = { key: placed.key, id: (await owner.query("select id from orders where key = $1", [placed.key])).rows[0].id };
  const who = { storeId: b.store, personId: b.person, role: "owner" as const };
  await confirmMoney(who, orderB.id);
  await writeRefund(who, orderB.id, 50, "test");
  await askRefund(b.store, orderB.key, "A private reason");
  await invite(b.store, b.person, "new@example.com", "order_manager");
  await owner.query("update orders set rider_by = 'shop', address = '1 Private Road' where id = $1", [orderB.id]);
  await owner.query("insert into couriers (user_id, name, phone, vehicle, region, areas, status) values ($1, 'Rider', '08030000000', 'foot', 'Lagos', 'Ikeja', 'approved')", [b.person]);
  await owner.query("insert into delivery_jobs (store_id, order_id, courier_id, asked_by, fee_minor) select $1, $2, id, 'shop', 100 from couriers where user_id = $3", [b.store, orderB.id, b.person]);
  await asStore(b.store, async (tx) => {
    await tx.insert(daysOff).values({ storeId: b.store, day: "2030-01-01" });
    await tx.insert(orderMessages).values({ storeId: b.store, orderId: orderB.id, sender: "shop", body: "Private" });
    await tx.insert(orderFiles).values({ storeId: b.store, orderId: orderB.id, sender: "shop", name: "a.pdf", mime: "application/pdf", size: 1, bytes: Buffer.from("x") });
    await tx.update(stores).set({ publishedAt: null });
  });
});
afterAll(() => owner.end());

const tenantTables = { deliveryJobs, stores, storeProfiles, storeDomains, storeMembers, assets, products, productPhotos, auditLog, storeSettings, productVariants, customers, deliveryAreas, discounts, orders, orderLines, orderEvents, stockMoves, payments, refunds, refundRequests, notices, storeInvites, daysOff, orderMessages, orderFiles };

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
    await expect(asStore(a.store, (tx) => setSlug(tx, a.store, a.person, `bayo-${tag}`))).rejects.toThrow(/already used/);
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

describe("a place on the market", () => {
  test("a shop can ask, but cannot approve itself, read how it paid or see another shop's", async () => {
    const run = (s: { store: string }, text: string) => asStore(s.store, (tx) => tx.execute(sql.raw(text)));
    await run(b, `insert into market_listings (store_id) values ('${b.store}')`);
    expect((await run(a, "select store_id from market_listings")).rows).toEqual([]);
    for (const text of ["select payment_note from market_listings", "update market_listings set approved = true", "update market_listings set paid_until = '2099-01-01'", "update market_listings set decided_at = now()",
      `insert into market_listings (store_id, approved) values ('${a.store}', true)`, "delete from market_listings", "update kinds set name = 'x'"]) await refused(run(b, text), /permission denied/);
    await refused(run(a, `insert into market_listings (store_id) values ('${b.store}')`), /row-level security/);
    expect((await run(a, "update market_listings set asked_at = now()")).rowCount).toBe(0);
    await refused(asPublic((tx) => tx.execute(sql`select approved from market_listings`)), /permission denied/);
    expect((await asPublic((tx) => tx.execute(sql`select store_id from market_listings where store_id = ${b.store}`))).rows).toEqual([]);
  });
});

describe("orders and customers", () => {
  test("every table that belongs to a shop is in the list above", async () => {
    const { rows } = await owner.query(`select distinct table_name from information_schema.columns where table_schema = 'public' and column_name = 'store_id' and table_name in (select tablename from pg_tables where schemaname = 'public') order by 1`);
    const listed = Object.keys(tenantTables).map((n) => n.replace(/[A-Z]/g, (c) => `_${c.toLowerCase()}`));
    // A shop may not read every column of its place on the market, so that table has its own test below.
    expect(rows.map((r) => r.table_name).filter((n) => !listed.includes(n) && n !== "market_listings" && n !== "mails")).toEqual([]);
  });
  test("no shop can read or write emails, and a refund request opens only with its own order's key", async () => {
    const anyone: ((tx: Tx) => PromiseLike<unknown>)[] = [(tx: Tx) => tx.select({ id: mails.id }).from(mails), (tx: Tx) => tx.update(mails).set({ status: "waiting" }), (tx: Tx) => tx.delete(mails)];
    for (const run of anyone) {
      const work = async (tx: Tx) => run(tx);
      await refused(asStore(a.store, work), /permission denied/);
      await refused(asPublic(work), /permission denied/);
      await refused(asPerson(a.person, work), /permission denied/);
    }
    // An administrator sees that an email is stuck, and never the link inside it, which would open the order.
    await refused(asAdmin((tx) => tx.select({ url: mails.linkUrl }).from(mails)), /permission denied/);
    await refused(asAdmin((tx) => tx.select().from(refundRequests)), /permission denied/);
    await refused(asAdmin((tx) => tx.select({ key: orders.key }).from(orders)), /permission denied/);
    await refused(asAdmin((tx) => tx.select({ name: orders.name }).from(orders)), /permission denied/);
    const see = (store: string, key: string) => asCheckout(store, key, (tx) => tx.select().from(refundRequests));
    expect(await see(b.store, orderB.key)).toHaveLength(1);
    for (const [store, key] of [[b.store, ""], [b.store, "x".repeat(32)], [a.store, orderB.key]] as const) expect(await see(store, key)).toEqual([]);
    await refused(asCheckout(b.store, "x".repeat(32), (tx) => tx.insert(refundRequests).values({ storeId: b.store, orderId: orderB.id, reason: "Not mine" })), /row-level security/);
    await refused(asCheckout(b.store, orderB.key, (tx) => tx.insert(refundRequests).values({ storeId: b.store, orderId: orderB.id, reason: "Mine", status: "refunded" })), /row-level security/);
    await refused(asCheckout(b.store, orderB.key, (tx) => tx.update(refundRequests).set({ status: "refunded" })), /permission denied/);
    // A shop answers requests. It cannot make one up.
    await refused(asStore(b.store, (tx) => tx.insert(refundRequests).values({ storeId: b.store, orderId: orderB.id, reason: "Made up" })), /permission denied/);
    expect((await asStore(a.store, (tx) => tx.update(refundRequests).set({ status: "declined" }).where(eq(refundRequests.orderId, orderB.id)))).rowCount).toBe(0);
  });
  test("a customer's key opens that order and nothing else", async () => {
    const see = (store: string, key: string) => asCheckout(store, key, async (tx) => [(await tx.select().from(orders)).length, (await tx.select().from(orderLines)).length, (await tx.select().from(payments)).length]);
    expect(await see(b.store, orderB.key)).toEqual([1, 1, 1]);
    expect(await see(b.store, "")).toEqual([0, 0, 0]);
    expect(await see(b.store, "x".repeat(32))).toEqual([0, 0, 0]);
    expect(await see(a.store, orderB.key)).toEqual([0, 0, 0]);
  });
  test("the checkout cannot read customers, the team or invitations, or change a price", async () => {
    for (const table of [customers, storeInvites, storeMembers]) await refused(asCheckout(b.store, orderB.key, (tx) => tx.select().from(table)), /permission denied/);
    await refused(asCheckout(b.store, orderB.key, (tx) => tx.update(products).set({ priceMinor: 1 })), /permission denied/);
    await refused(asCheckout(b.store, orderB.key, (tx) => tx.update(orders).set({ totalMinor: 1 })), /permission denied/);
  });
  test("a shop cannot make up an order or change what one cost", async () => {
    await refused(asStore(b.store, (tx) => tx.update(orders).set({ totalMinor: 1 })), /permission denied/);
    await refused(asStore(b.store, (tx) => tx.delete(orders)), /permission denied/);
    await refused(asStore(b.store, (tx) => tx.update(orderEvents).set({ what: "x" })), /permission denied/);
    await refused(asStore(b.store, (tx) => tx.update(payments).set({ amountMinor: 1 })), /permission denied/);
  });
  test("visitors cannot read orders, customers or bank details", async () => {
    for (const table of [orders, orderLines, customers, payments, discounts, notices]) await refused(asPublic((tx) => tx.select().from(table)), /permission denied/);
    await refused(asPublic((tx) => tx.select({ x: storeSettings.bankAccountNumber }).from(storeSettings)), /permission denied/);
  });
  test("one shop cannot move or refund another shop's order", async () => {
    const thief = { storeId: a.store, personId: a.person, role: "owner" as const };
    await expect(confirmMoney(thief, orderB.id)).rejects.toThrow(/could not be found/);
    await expect(writeRefund(thief, orderB.id, 10, "")).rejects.toThrow(/could not be found/);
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
