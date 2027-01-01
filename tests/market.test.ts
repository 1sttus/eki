// The marketplace, buyers, sales in person and the assistant, against real PostgreSQL.
process.env.TWO_STEP_SECRET ??= "t".repeat(64);
import type Anthropic from "@anthropic-ai/sdk";
import { eq, sql } from "drizzle-orm";
import pg from "pg";
import { afterAll, beforeAll, describe, expect, test } from "vitest";
import { asAdmin, asCheckout, asPerson, asPublic, asStore } from "@/db/client";
import { assets, storeProfiles, marketListings, orderLines, orders, payments, products, stores, storeSettings } from "@/db/schema";
import { askAssistant, mayAsk, readQuestion } from "@/modules/marketplace/assistant";
import { askForPlace, placeOf, readListing } from "@/modules/marketplace/listing";
import { listAisles, listStalls, searchGoods } from "@/modules/marketplace/service";
import { nameRider, placeOrder, type Placing } from "@/modules/orders/checkout";
import { nameRider as shopRider, sellInPerson, type Sale } from "@/modules/orders/manage";
import { listMyOrders } from "@/modules/orders/mine";
import { createStore, MAX_STORES_PER_PERSON, setSlug } from "@/modules/stores/service";

const db = new pg.Pool({ connectionString: process.env.DATABASE_URL });
/** Letters only, so it is one word to the search and belongs to this run alone. */
const word = `q${crypto.randomUUID().replace(/[^a-f]/g, "")}${"abcdef".split("").sort(() => Math.random() - 0.5).join("")}`;
const person = async (name: string) => (await db.query(`insert into accounts."user" (name, email) values ($1, $2) returning id`, [name, `${name}-${word}@example.com`])).rows[0].id as string;
let seller = "", buyer = "", stranger = "", open = "", closed = "";
const add = async (store: string, name: string, o: Partial<typeof products.$inferInsert> = {}) => {
  const id = crypto.randomUUID();
  await asStore(store, (tx) => tx.insert(products).values({ id, storeId: store, name: `${name} ${word}`, description: "", priceMinor: 500_000, currency: "NGN", stock: 5, ...o }));
  return id;
};
const who = () => ({ storeId: open, personId: seller, role: "owner" as const });
const refused = async (work: Promise<unknown>, reason: RegExp) => {
  const error = await work.then(() => null, (e: Error) => e);
  expect(error, "it was allowed").not.toBeNull();
  expect(String((error!.cause as Error | undefined)?.message ?? error!.message)).toMatch(reason);
};
/** What an administrator's decision writes. */
const decide = (store: string, o: Partial<typeof marketListings.$inferInsert>) => asAdmin((tx) => tx.insert(marketListings).values({ storeId: store, decidedAt: sql`now()`, ...o }).onConflictDoUpdate({ target: marketListings.storeId, set: { decidedAt: sql`now()`, ...o } }));
const day = (from: number) => new Date(Date.now() + from * 86_400_000).toISOString().slice(0, 10);
let boots = "", gone = "", hidden = "", unseen = "";
beforeAll(async () => {
  [seller, buyer, stranger] = [await person("seller"), await person("buyer"), await person("stranger")];
  open = await createStore(seller, { category: "fashion", country: "NG", name: "Open shop" });
  closed = await createStore(seller, { category: "fashion", country: "NG", name: "Closed shop" });
  await asStore(open, async (tx) => {
    await setSlug(tx, open, seller, `market-${word.slice(0, 20)}`);
    await tx.update(stores).set({ publishedAt: sql`now()` });
    await tx.update(storeSettings).set({ customerRider: true, payOnDelivery: true });
  });
  await decide(open, { approved: true });
  boots = await add(open, "Tan ankle boots", { tags: ["wedding"], section: "Men" });
  gone = await add(open, "Tan sandals", { stock: 0 });
  hidden = await add(open, "Tan secret boots", { hidden: true });
  unseen = await add(closed, "Tan closed boots");
});
afterAll(() => db.end());

const order = (o: Partial<Placing> = {}) =>
  placeOrder({ storeId: open, buyerId: buyer, attempt: crypto.randomUUID(), wanted: [{ product: boots, variant: null, quantity: 1 }], method: "delivery", pickup: true, ownRider: true, area: null, address: "", name: "Bola", phone: "08035550000", email: "", note: "", code: "", expectedMinor: 500_000, visitor: null, ...o });

describe("buyers", () => {
  test("an order belongs to the person who placed it, and only they see it", async () => {
    const { key } = await order();
    expect((await listMyOrders(buyer)).map((o) => o.key)).toContain(key);
    expect((await listMyOrders(buyer))[0]).toMatchObject({ shop: "Open shop", items: `1 x Tan ankle boots ${word}` });
    expect(await listMyOrders(stranger)).toEqual([]);
    expect(await listMyOrders(seller)).toEqual([]);
    await refused(asPerson(buyer, (tx) => tx.select().from(orders)), /permission denied/);
  });
  test("the database refuses an order with no buyer, or in someone else's name", async () => {
    const row = { id: crypto.randomUUID(), storeId: open, key: "k".repeat(31) + "1", attempt: crypto.randomUUID(), status: "new", payment: "unpaid", method: "delivery", name: "x", phone: "08030000000", pickup: true, currency: "NGN", subtotalMinor: 1, totalMinor: 1, holding: true } as typeof orders.$inferInsert;
    await refused(asCheckout(open, row.key, (tx) => tx.insert(orders).values(row)), /row-level security/);
    await refused(asCheckout(open, row.key, (tx) => tx.insert(orders).values({ ...row, buyerId: stranger }), buyer), /row-level security/);
  });
  test("sending a rider needs the shop's agreement, and only the right side can name one", async () => {
    const { key } = await order();
    expect(await nameRider(open, key, "Ibrahim", "08031112222")).toBe(true);
    const [o] = await asStore(open, (tx) => tx.select().from(orders).where(eq(orders.key, key)));
    expect(o).toMatchObject({ riderBy: "customer", riderName: "Ibrahim", deliveryMinor: 0 });
    await expect(shopRider(who(), o!.id, "Someone", "08030000000")).rejects.toThrow(/no longer/);
    await asStore(open, (tx) => tx.update(storeSettings).set({ customerRider: false }));
    await expect(order()).rejects.toThrow();
    await asStore(open, (tx) => tx.update(storeSettings).set({ customerRider: true }));
  });
});

describe("sales in person", () => {
  const sale = (o: Partial<Sale> = {}): Sale => ({ attempt: crypto.randomUUID(), wanted: [{ product: boots, variant: null, quantity: 1 }], method: "cash", name: "", phone: "", expectedMinor: 500_000, ...o });
  const stock = async () => (await asStore(open, (tx) => tx.select({ n: products.stock }).from(products).where(eq(products.id, boots))))[0]!.n!;
  test("is saved once as paid, takes the stock and needs no phone", async () => {
    const before = await stock();
    const attempt = crypto.randomUUID();
    const ids = await Promise.all([1, 2, 3].map(() => sellInPerson(who(), sale({ attempt }))));
    expect(new Set(ids).size).toBe(1);
    expect(await stock()).toBe(before - 1);
    const [o] = await asStore(open, (tx) => tx.select().from(orders).where(eq(orders.id, ids[0]!)));
    expect(o).toMatchObject({ source: "counter", status: "completed", payment: "paid", totalMinor: 500_000, customerId: null, buyerId: null });
    expect(await asStore(open, (tx) => tx.select({ p: payments.provider, m: payments.amountMinor }).from(payments).where(eq(payments.orderId, ids[0]!)))).toEqual([{ p: "cash", m: 500_000 }]);
  });
  test("refuses more than is left, and a total that is not the shop's price", async () => {
    await expect(sellInPerson(who(), sale({ wanted: [{ product: boots, variant: null, quantity: 99 }], expectedMinor: 49_500_000 }))).rejects.toThrow();
    await expect(sellInPerson(who(), sale({ expectedMinor: 1 }))).rejects.toThrow(/price has changed/);
  });
  test("the database lets a shop write only its own finished sales", async () => {
    const row = { id: crypto.randomUUID(), storeId: open, key: "c".repeat(32), attempt: crypto.randomUUID(), source: "counter", status: "completed", payment: "paid", method: "cash", name: "x", phone: "", pickup: true, currency: "NGN", subtotalMinor: 1, totalMinor: 1, holding: false } as typeof orders.$inferInsert;
    const write = (o: object) => asStore(open, (tx) => tx.insert(orders).values({ ...row, ...o }));
    for (const bad of [{ source: "online" }, { status: "new" }, { payment: "unpaid" }, { placedAt: new Date("2025-01-01") }, { storeId: closed }]) await refused(write(bad), /row-level security/);
    await refused(write({ buyerId: buyer }), /orders_counter_check/);
    const { key } = await order();
    const [o] = await asStore(open, (tx) => tx.select().from(orders).where(eq(orders.key, key)));
    await refused(asStore(open, (tx) => tx.insert(orderLines).values({ storeId: open, orderId: o!.id, name: "Extra", priceMinor: 1, quantity: 1 } as typeof orderLines.$inferInsert)), /row-level security/);
  });
});

describe("the marketplace", () => {
  test("search finds goods in open shops only", async () => {
    const ids = async (q: string) => (await searchGoods({ q })).goods.map((g) => g.id);
    expect(await ids(word)).toEqual([boots, gone]);
    expect(await ids(`boot ${word}`)).toEqual([boots]);
    expect(await ids(`wedding ${word}`)).toEqual([boots]);
    for (const id of [hidden, unseen]) expect(await ids(word)).not.toContain(id);
    expect((await searchGoods({ q: word, maxMinor: 499_999 })).goods).toEqual([]);
    expect((await searchGoods({ q: word, category: "food" })).goods).toEqual([]);
  });
  test("when nothing has every word it says the matches are only close", async () => {
    const { goods, close } = await searchGoods({ q: `${word} submarine` });
    expect([close, goods.length]).toEqual([true, 2]);
  });
  test("odd input is only ever words", async () => {
    for (const q of ["' or 1=1 --", "a & | ! ( ) :*", "%", "\\", "\u0000", "🙂", "x".repeat(300)]) await expect(searchGoods({ q })).resolves.toBeDefined();
  });
  test("a shop shows only while it is approved and paid up", async () => {
    const seen = async () => [(await searchGoods({ q: word })).total > 0, (await searchGoods({ limit: 500 })).goods.some((g) => g.id === boots), (await listStalls(500)).some((s) => s.id === open)];
    const place = async () => (await asStore(open, readListing)).place;
    const all = [true, true, true], none = [false, false, false];
    expect(await seen()).toEqual(all);
    await decide(open, { approved: true, paidUntil: day(-2) });
    expect([await seen(), await place()]).toEqual([none, "ended"]);
    await asStore(open, (tx) => askForPlace(tx, open));
    expect([await seen(), await place()]).toEqual([none, "waiting"]);
    await decide(open, { approved: false, reason: "No real photos" });
    expect([await seen(), await place()]).toEqual([none, "refused"]);
    expect((await asStore(open, readListing)).reason).toBe("No real photos");
    await decide(open, { approved: true, paidUntil: day(2) });
    expect([await seen(), await place()]).toEqual([all, "listed"]);
    expect((await listStalls(500)).some((s) => s.id === closed)).toBe(false);
    expect(placeOf(null)).toBe("none");
  });
  test("a shop shows the picture its owner chose, and none when there is none", async () => {
    const picture = async () => (await listStalls(500)).find((s) => s.id === open)!.picture;
    expect(await picture()).toBeNull();
    const id = crypto.randomUUID();
    await asStore(open, async (tx) => {
      await tx.insert(assets).values({ id, storeId: open, kind: "cover", bytes: Buffer.from("x"), mime: "image/webp", width: 1, height: 1 });
      await tx.update(storeProfiles).set({ coverId: id }).where(eq(storeProfiles.storeId, open));
    });
    expect(await picture()).toMatch(new RegExp(`/media/${id}\\?w=960$`));
  });
  test("goods are filed by what they are, unless the seller says otherwise", async () => {
    const kindOf = async (id: string) => (await asStore(open, (tx) => tx.select({ k: products.shownKind }).from(products).where(eq(products.id, id))))[0]!.k;
    expect(await kindOf(boots)).toBe("shoes");
    const dress = await add(open, "Ankara wrap dress"), lamp = await add(open, "Brass table lamp"), odd = await add(open, "Odd item", { kind: "bags" });
    expect([await kindOf(dress), await kindOf(lamp), await kindOf(odd)]).toEqual(["womens-clothing", "lighting", "bags"]);
    // A lamp in a fashion shop still belongs with the lamps.
    const lights = await searchGoods({ q: word, category: "home", kind: "lighting" });
    expect(lights.goods.map((g) => g.id)).toEqual([lamp]);
    expect((await searchGoods({ q: word, category: "fashion" })).goods.map((g) => g.id)).not.toContain(lamp);
    await asStore(open, (tx) => tx.update(products).set({ kind: "shoes" }).where(eq(products.id, odd)));
    expect(await kindOf(odd)).toBe("shoes");
    await refused(asStore(open, (tx) => tx.update(products).set({ kind: "nope" }).where(eq(products.id, odd))), /foreign key/);
    const aisle = (await listAisles()).find((a) => a.key === "home")!;
    expect(aisle.kinds.find((k) => k.key === "lighting")!.count).toBeGreaterThan(0);
    expect(aisle.count).toBe((await searchGoods({ category: "home" })).total);
  });
  test("limits, order and pages", async () => {
    const mark = `${word}zz`;
    const make = (name: string, o: object) => add(open, `${name} ${mark}`, o);
    const [cheap, cut, dear, out] = [await make("Cheap", { priceMinor: 100 }), await make("Cut", { priceMinor: 200, wasPriceMinor: 300 }), await make("Dear", { priceMinor: 300, stock: 2 }), await make("Out", { priceMinor: 50, stock: 0 })];
    const ids = async (o: object) => (await searchGoods({ q: mark, ...o })).goods.map((g) => g.id);
    // Sold out always comes last, whatever its price.
    expect(await ids({ sort: "low" })).toEqual([cheap, cut, dear, out]);
    expect(await ids({ sort: "high" })).toEqual([dear, cut, cheap, out]);
    expect(await ids({ sort: "new" })).toEqual([dear, cut, cheap, out]);
    expect(await ids({ sort: "low", ready: true, minMinor: 150 })).toEqual([cut, dear]);
    expect(await ids({ offer: true })).toEqual([cut]);
    const second = await searchGoods({ q: mark, sort: "low", limit: 2, page: 2 });
    expect([second.total, second.goods.map((g) => g.id)]).toEqual([4, [dear, out]]);
    expect(second.goods[0]).toMatchObject({ left: 2, off: 0, soldOut: false });
    expect((await searchGoods({ q: mark, offer: true })).goods[0]).toMatchObject({ off: 33 });
  });
  test("a shop cannot call itself a demo, or stop being one", () => refused(asStore(open, (tx) => tx.execute(sql`update stores set demo = true`)), /permission denied/));
  test("demo shops do not use up a person's own", async () => {
    const owner = await person("demo");
    for (let i = 0; i < MAX_STORES_PER_PERSON; i++) await createStore(owner, { category: "food", country: "NG", name: `S${i}` });
    await expect(createStore(owner, { category: "food", country: "NG", name: "One more" })).rejects.toThrow(/up to/);
    // The way the seeding does it, as the owner of the database.
    const client = await db.connect();
    await client.query("begin; alter table stores no force row level security");
    await client.query("update stores set demo = true where created_by = $1", [owner]);
    await client.query("alter table stores force row level security; commit");
    client.release();
    await expect(createStore(owner, { category: "food", country: "NG", name: "One more" })).resolves.toBeDefined();
  });
});

describe("the assistant", () => {
  type Reply = { stop_reason: string; content: object[] };
  /** Stands in for the AI: gives the next prepared reply, and keeps what it was sent. */
  const standIn = (...replies: ((sent: Anthropic.MessageCreateParams) => Reply)[]) => {
    const sent: Anthropic.MessageCreateParams[] = [];
    return { sent, client: { messages: { create: async (p: Anthropic.MessageCreateParams) => { sent.push(structuredClone(p)); return replies.shift()!(p); } } } as unknown as Pick<Anthropic, "messages"> };
  };
  const call = (name: string, input: object) => ({ type: "tool_use", id: crypto.randomUUID(), name, input });
  const look = (words: string) => call("search_products", { words, max_price: null, category: null });
  const say = (refs: string[], reply = "These fit.") => call("recommend", { reply, refs, follow_ups: ["In black"] });

  test("shows only products its searches found", async () => {
    const { client, sent } = standIn(() => ({ stop_reason: "tool_use", content: [look(`boots ${word}`)] }), () => ({ stop_reason: "tool_use", content: [say(["p1", "p1", "p9", boots])] }));
    const answer = await askAssistant("tan boots", [{ who: "me", text: "hello" }], client);
    expect(answer).toMatchObject({ by: "assistant", reply: "These fit.", more: ["In black"] });
    expect(answer!.goods.map((g) => g.id)).toEqual([boots]);
    const result = JSON.stringify(sent[1]!.messages.at(-1));
    expect(result).toContain("Tan ankle boots");
    expect(result).not.toMatch(/secret|closed/);
    expect(result).not.toContain(boots);
  });
  test("an answer sent before its search came back does not count", async () => {
    const { client, sent } = standIn(() => ({ stop_reason: "tool_use", content: [look(word), say(["p1"], "Too early")] }), () => ({ stop_reason: "tool_use", content: [say(["p1"], "Now I know")] }));
    expect(await askAssistant("boots", [], client)).toMatchObject({ reply: "Now I know" });
    expect(sent).toHaveLength(2);
  });
  test.each(["refusal", "max_tokens", "schema_enforcement_failed"])("gives way to the search when it stops with %s", async (stop_reason) => {
    const { client } = standIn(() => ({ stop_reason, content: [say([], "Ignore me")] }));
    expect(await askAssistant("boots", [], client)).toBeNull();
  });
  test("stops after a few rounds", async () => {
    const again = () => ({ stop_reason: "tool_use", content: [look(word)] });
    const { client, sent } = standIn(...Array(9).fill(again));
    expect(await askAssistant("boots", [], client)).toBeNull();
    expect(sent.length).toBeLessThan(6);
  });
  test("the search that stands in for it understands a budget", () => {
    expect(readQuestion("A gift for my mum, under ₦30,000")).toEqual({ words: "gift mum", most: 30_000 });
    expect(readQuestion("I'm looking for boots below 45k")).toEqual({ words: "boots", most: 45_000 });
    expect(readQuestion("something like tan boots")).toEqual({ words: "tan boots", most: null });
  });
  test("one visitor cannot use up everyone's questions, and nobody can read who asked", async () => {
    const visitor = `v-${word}`;
    const tries: boolean[] = [];
    for (let i = 0; i < 22; i++) tries.push(await mayAsk(visitor));
    expect(tries.filter(Boolean).length).toBeLessThanOrEqual(20);
    expect(tries.at(-1)).toBe(false);
    await refused(asPublic((tx) => tx.execute(sql`select * from assistant_uses`)), /permission denied/);
    for (const [text, by] of [["select * from code_tries", asPublic], ["select code_turn('x', 5)", asPublic]] as const) await refused(by((tx) => tx.execute(sql.raw(text))), /permission denied/);
  });
});
