// Services, bookings, categories sellers name themselves, and a new shop's checkout, against real PostgreSQL.
process.env.TWO_STEP_SECRET ??= "t".repeat(64);
import { eq, sql } from "drizzle-orm";
import pg from "pg";
import { afterAll, beforeAll, describe, expect, test } from "vitest";
import { asAdmin, asStore } from "@/db/client";
import { marketListings, orders, products, productVariants, stores } from "@/db/schema";
import { listAisles, namedKinds, searchGoods } from "@/modules/marketplace/service";
import { checkoutOptions, placeOrder, type Placing } from "@/modules/orders/checkout";
import { confirmMoney, moveOrder } from "@/modules/orders/manage";
import { listMyOrders } from "@/modules/orders/mine";
import { dayIn, waysFor } from "@/modules/orders/ways";
import { ownName } from "@/modules/stores/kinds";
import { readProductForm, writeProduct, type ProductInput } from "@/modules/stores/products";
import { createStore, setSlug } from "@/modules/stores/service";

const db = new pg.Pool({ connectionString: process.env.DATABASE_URL });
const tag = crypto.randomUUID().replace(/[^a-f]/g, "").padEnd(6, "x").slice(0, 8);
const person = async (name: string) => (await db.query(`insert into accounts."user" (name, email) values ($1, $2) returning id`, [name, `${name}-${crypto.randomUUID()}@example.com`])).rows[0].id as string;
let owner = "", buyer = "", shop = "", other = "";
const open = async (name: string, category: string, ownTrade?: string) => {
  const id = await createStore(owner, { category, country: "NG", name, ownTrade });
  await asStore(id, async (tx) => { await setSlug(tx, id, owner, `${name.toLowerCase()}-${crypto.randomUUID().slice(0, 8)}`); await tx.update(stores).set({ publishedAt: sql`now()` }); });
  await asAdmin((tx) => tx.insert(marketListings).values({ storeId: id, decidedAt: sql`now()`, approved: true }));
  return id;
};
const add = (store: string, name: string, o: Partial<ProductInput> = {}, id: string | null = null) =>
  asStore(store, (tx) => writeProduct(tx, { storeId: store, personId: owner, currency: "NGN" }, id, { name, description: "", priceMinor: 500_000, wasPriceMinor: null, section: "", featured: false, hidden: false, tags: [], options: [], variants: [], stock: null, ...o }));
const kindOf = async (store: string, id: string) => (await asStore(store, (tx) => tx.select().from(products).where(eq(products.id, id))))[0]!;
const book = (ids: string[], o: Partial<Placing> = {}) => placeOrder({ storeId: shop, buyerId: buyer, attempt: crypto.randomUUID(), wanted: ids.map((product) => ({ product, variant: null, quantity: 1 })), method: "delivery", pickup: false, area: null, address: "", name: "Chidi Okafor", phone: "08035551234", email: "", note: "", code: "", expectedMinor: 500_000 * ids.length, visitor: null, ...o });
const read = async (key: string) => (await asStore(shop, (tx) => tx.select().from(orders).where(eq(orders.key, key))))[0]!;
const who = () => ({ storeId: shop, personId: owner, role: "owner" as const });
const soon = dayIn("Africa/Lagos", 3);
let haircut = "", logo = "", visit = "", cream = "";
beforeAll(async () => {
  [owner, buyer] = [await person("seller"), await person("buyer")];
  shop = await open("Kemi", "services");
  other = await open("Paws", "other", `Pets ${tag}`);
  haircut = await add(shop, "Low cut and beard trim", { serviceAt: "shop" });
  visit = await add(shop, "Bridal make-up", { serviceAt: "customer" });
  logo = await add(shop, "Logo design", { serviceAt: "online" });
  cream = await add(shop, "Shea butter cream", { stock: 5 });
});
afterAll(() => db.end());

describe("a new shop", () => {
  test("takes orders on èki from the first day, to collect and pay for in person", async () =>
    expect(await checkoutOptions(shop)).toMatchObject({ open: true, sends: true, pickup: true, methods: ["delivery"], areas: [] }));
  test("has to say what it sells when it is not on the list", () => expect(createStore(owner, { category: "other", country: "NG", name: "X", ownTrade: " " })).rejects.toThrow(/Say what you sell/));
});

describe("where things can be done", () => {
  const all = { pickup: true, rider: true, areas: true };
  test("goods travel, services are done somewhere, and both together only where both can be", () => {
    expect(waysFor([null], all)).toMatchObject({ booking: false, dated: false, pickup: true, rider: true, areas: true, shop: false, customer: false, online: false });
    expect(waysFor(["either"], all)).toMatchObject({ booking: true, dated: true, pickup: false, areas: false, shop: true, customer: true, online: false });
    expect(waysFor(["online"], all)).toMatchObject({ booking: true, dated: false, shop: false, online: true });
    expect(waysFor([null, "shop"], all)).toMatchObject({ booking: false, dated: true, pickup: true, rider: false, areas: false });
    expect(waysFor([null, "customer"], all)).toMatchObject({ pickup: false, areas: true });
    expect(waysFor(["shop", "customer"], all)).toMatchObject({ shop: false, customer: false, online: false });
  });
});

describe("a booking", () => {
  test("needs a day that has not passed and a place the service is done", async () => {
    await expect(book([haircut], { doneAt: "shop" })).rejects.toThrow(/day you would like/);
    await expect(book([haircut], { doneAt: "shop", bookedFor: dayIn("Africa/Lagos", -1) })).rejects.toThrow(/from today/);
    await expect(book([haircut], { doneAt: "customer", address: "12 Allen Avenue", bookedFor: soon })).rejects.toThrow(/where you would like/);
    await expect(book([haircut], { pickup: true, bookedFor: soon })).rejects.toThrow(/where you would like/);
    await expect(book([visit], { doneAt: "customer", bookedFor: soon })).rejects.toThrow(/address to come to/);
    await expect(book([haircut, visit], { doneAt: "shop", bookedFor: soon })).rejects.toThrow(/where you would like/);
    await expect(book([cream], { doneAt: "shop", bookedFor: soon })).rejects.toThrow(/get your order/);
  });
  test("is agreed, then done and paid, with nothing to pack or send", async () => {
    const { key } = await book([haircut], { doneAt: "shop", bookedFor: soon, bookedTime: "14:30" });
    const o = await read(key);
    expect(o).toMatchObject({ doneAt: "shop", bookedFor: soon, bookedTime: "14:30", riderBy: null, address: "", deliveryMinor: 0, status: "new" });
    expect((await listMyOrders(buyer)).find((m) => m.key === key)).toMatchObject({ doneAt: "shop", booked: expect.stringContaining("14:30") });
    expect((await moveOrder(who(), o.id, "new")).to).toBe("accepted");
    expect((await moveOrder(who(), o.id, "accepted")).to).toBe("completed");
    expect(await read(key)).toMatchObject({ status: "completed", payment: "paid" });
  });
  test("agreed by transfer waits for the money before it is done, and does not close in the meantime", async () => {
    await asStore(shop, (tx) => tx.execute(sql`update store_settings set pay_transfer = true, bank_name = 'B', bank_account_number = '0123456789', bank_account_name = 'K'`));
    const { key } = await book([visit], { doneAt: "customer", address: "12 Allen Avenue, Ikeja", bookedFor: soon, method: "transfer" });
    const o = await read(key);
    expect(o).toMatchObject({ pickup: false, address: "12 Allen Avenue, Ikeja", area: "" });
    await moveOrder(who(), o.id, "new");
    expect((await read(key)).holdUntil).toBeNull();
    await expect(moveOrder(who(), o.id, "accepted")).rejects.toThrow(/Confirm the payment/);
    await confirmMoney(who(), o.id);
    expect((await moveOrder(who(), o.id, "accepted")).to).toBe("completed");
  });
  test("online work needs no day", async () => expect(await read((await book([logo], { doneAt: "online" })).key)).toMatchObject({ doneAt: "online", bookedFor: null }));
  test("goods and a service at the shop go together, and the goods are still counted", async () => {
    const o = await read((await book([cream, haircut], { pickup: true, bookedFor: soon })).key);
    expect(o).toMatchObject({ doneAt: null, pickup: true, bookedFor: soon });
    expect((await kindOf(shop, cream)).stock).toBe(4);
  });
});

describe("what a service is filed as", () => {
  test("services with services and goods with goods, by their own words", async () => {
    const [a, b, c, d] = await Promise.all([kindOf(shop, haircut), kindOf(shop, visit), kindOf(shop, logo), kindOf(shop, cream)]);
    expect([a.shownKind, b.shownKind, c.shownKind, d.shownKind]).toEqual(["barber", "make-up-artist", "graphic-design", "skin-care"]);
    const error = await add(shop, "Trim", { serviceAt: "shop", kind: "shoes" }).then(() => null, (e: Error) => String((e.cause as Error)?.message ?? e.message));
    expect(error).toMatch(/filed with services/);
  });
  test("goods that become a service stop being counted, sizes too", async () => {
    const one = await add(shop, "Table", { stock: 3 });
    await add(shop, "Table hire", { serviceAt: "customer" }, one);
    expect(await kindOf(shop, one)).toMatchObject({ stock: null, serviceAt: "customer" });
    const sized = { options: ["Type"], variants: [{ choices: ["Small"], priceMinor: null, stock: 2 }, { choices: ["Big"], priceMinor: null, stock: 4 }] };
    const two = await add(shop, "Tent", sized);
    await add(shop, "Tent hire", { ...sized, serviceAt: "customer", variants: sized.variants.map((v) => ({ ...v, stock: null })) }, two);
    expect((await kindOf(shop, two)).stock).toBeNull();
    expect((await asStore(shop, (tx) => tx.select().from(productVariants).where(eq(productVariants.productId, two)))).every((v) => v.stock === null)).toBe(true);
  });
  test("the form drops stock from a service and asks what an own category is called", () => {
    expect(readProductForm({ name: "Cut", price: "5000", what: "service", serviceAt: "shop", stock: "4" }, 2)).toMatchObject({ input: { serviceAt: "shop", stock: null } });
    expect(readProductForm({ name: "Lead", price: "5000", kind: "own", ownKind: "" }, 2)).toMatchObject({ fields: { ownKind: expect.any(String) } });
    expect(readProductForm({ name: "Lead", price: "5000", kind: "own", ownKind: "  pet   supplies " }, 2)).toMatchObject({ input: { kind: null, ownKind: "Pet supplies" } });
  });
});

describe("a category in the seller's own words", () => {
  test("shows on the market once something is listed in it, and one spelling serves everyone", async () => {
    const name = `Drones ${tag}`;
    expect((await namedKinds())).not.toContain(name);
    const first = await add(shop, "Camera kit", { ownKind: name });
    await add(other, "Racing kit", { ownKind: name.toLowerCase() });
    const aisle = (await listAisles()).find((a) => a.key === "other")!;
    const kind = aisle.kinds.find((k) => k.key === `own:${name.toLowerCase()}`)!;
    expect(kind.count).toBe(2);
    expect((await searchGoods({ kind: kind.key })).total).toBe(2);
    await asStore(shop, (tx) => tx.update(products).set({ hidden: true }).where(eq(products.id, first)));
    expect((await searchGoods({ kind: kind.key })).total).toBe(1);
  });
  test("a whole shop can have its own, which its goods take unless they say otherwise", async () => {
    const lead = await add(other, "Leather dog bag");
    expect((await kindOf(other, lead)).shownKind).toBeNull();
    expect((await searchGoods({ q: "leather dog", kind: `own:pets ${tag}` })).goods.map((g) => g.id)).toEqual([lead]);
  });
  test("changing the shop's trade files its goods again", async () => {
    await asStore(other, async (tx) => {
      await tx.update(stores).set({ category: "fashion", ownTrade: "" });
      await tx.execute(sql`select set_config('eki.refile', 'yes', true)`);
      await tx.update(products).set({ updatedAt: sql`now()` });
    });
    const [bag] = await asStore(other, (tx) => tx.select().from(products).where(eq(products.name, "Leather dog bag")));
    expect(bag!.shownKind).toBe("bags");
  });
  test("is a plain name and nothing else", () => {
    for (const good of ["Pet supplies", "Aṣọ òkè", "3D prints", "Baby & toddler", "Children's books"]) expect(ownName.safeParse(good).success, good).toBe(true);
    for (const bad of ["", "ab", "12345", "<b>Hi</b>", "www.site.com", "call me @ 080", "x".repeat(31), "🔥🔥 deals"]) expect(ownName.safeParse(bad).success, bad).toBe(false);
  });
});
