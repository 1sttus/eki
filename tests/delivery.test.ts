import pg from "pg";
import { eq, sql } from "drizzle-orm";
import { afterAll, beforeAll, beforeEach, describe, expect, test } from "vitest";
import { asAdmin, asCheckout, asPerson, asPublic, asStore } from "@/db/client";
import { auditLog, couriers, deliveryAreas, deliveryJobs, notices, orders, products, stores, storeSettings } from "@/db/schema";
import * as delivery from "@/modules/delivery/people";
import { nameRider, placeOrder } from "@/modules/orders/checkout";
import * as manage from "@/modules/orders/manage";
import { createStore, setSlug } from "@/modules/stores/service";

const tag = Math.random().toString(36).slice(2, 8);
const db = new pg.Pool({ connectionString: process.env.DATABASE_URL });
const newPerson = async (name: string) => (await db.query(`insert into accounts."user" (name, email) values ($1, $2) returning id`, [name, `${name}-${tag}@example.com`])).rows[0].id as string;
let shop: string, owner: string, buyer: string, rider: string, other: string, riderId: string, otherId: string;
const soup = crypto.randomUUID(), area = crypto.randomUUID();
const details = { name: "Tunde Bello", phone: "08031112222", vehicle: "motorcycle" as const, plate: "KJA123", region: "Lagos", areas: "Ikeja, Yaba", about: "" };

const order = async (by: "shop" | "customer" = "shop", method: "delivery" | "transfer" = "delivery") => {
  const { key } = await placeOrder({ storeId: shop, buyerId: buyer, attempt: crypto.randomUUID(), wanted: [{ product: soup, variant: null, quantity: 1 }], method, pickup: false, area, address: "12 Hidden Close", name: "Ada Private", phone: "08035556666", email: "", note: "", code: "", expectedMinor: 1000, visitor: "" });
  const [row] = (await db.query("select id from orders where key = $1", [key])).rows;
  await db.query("update orders set rider_by = $1 where id = $2", [by, row.id]);
  return { key, id: row.id as string };
};
const set = (id: string, change: Partial<typeof orders.$inferInsert>) => asStore(shop, (tx) => tx.update(orders).set(change).where(eq(orders.id, id)));
const mine = async (id: string, who = rider) => (await delivery.listJobs(who)).find((j) => j.id === id);
const booking = () => ({ courier: riderId, feeMinor: 150_000, note: "Ring twice" });
const refused = async (work: Promise<unknown>, reason: RegExp) => {
  const error = await work.then(() => null, (e: Error) => e);
  expect(error, "the database allowed it").not.toBeNull();
  expect(String((error!.cause as Error | undefined)?.message ?? error!.message)).toMatch(reason);
};

beforeAll(async () => {
  [owner, buyer, rider, other] = await Promise.all(["shopper", "buyer", "rider", "other"].map(newPerson)) as [string, string, string, string];
  shop = await createStore(owner, { category: "food", country: "NG", name: "Soup" });
  await asStore(shop, async (tx) => {
    await setSlug(tx, shop, owner, `soup-${tag}`);
    await tx.insert(products).values({ id: soup, storeId: shop, name: "Soup", description: "", priceMinor: 1000, currency: "NGN" });
    await tx.insert(deliveryAreas).values({ id: area, storeId: shop, name: "Ikeja", feeMinor: 0 });
    await tx.update(storeSettings).set({ payOnDelivery: true, payTransfer: true, bankName: "Bank", bankAccountNumber: "0123456789", bankAccountName: "Soup" });
    await tx.update(stores).set({ publishedAt: sql`now()` });
  });
  await delivery.saveCourier(rider, details);
  await delivery.saveCourier(other, { ...details, name: "Other Rider", phone: "08039998888" });
  riderId = (await delivery.readCourier(rider))!.id;
  otherId = (await delivery.readCourier(other))!.id;
});
beforeEach(async () => { for (const id of [riderId, otherId]) await delivery.decide(owner, id, "approved", ""); await delivery.setAvailable(rider, true); });
afterAll(() => db.end());

describe("an account to deliver", () => {
  test("starts as waiting, and nobody can approve themselves", async () => {
    const ada = await newPerson("fresh");
    await delivery.saveCourier(ada, details);
    expect((await delivery.readCourier(ada))!.status).toBe("waiting");
    await refused(asPerson(ada, (tx) => tx.update(couriers).set({ status: "approved" }).where(eq(couriers.userId, ada))), /permission denied/);
    await refused(asPerson(ada, (tx) => tx.execute(sql`insert into couriers (user_id, name, phone, vehicle, region, areas, status) values (${ada}::uuid, 'Ada', '08030000000', 'foot', 'Lagos', 'Yaba', 'approved')`)), /permission denied/);
  });
  test("one person can neither read nor change another's", async () => {
    expect((await asPerson(rider, (tx) => tx.select().from(couriers))).map((c) => c.userId)).toEqual([rider]);
    expect((await asPerson(rider, (tx) => tx.update(couriers).set({ available: false }).where(eq(couriers.id, otherId)))).rowCount).toBe(0);
    await refused(asPerson(rider, (tx) => tx.execute(sql`insert into couriers (user_id, name, phone, vehicle, region, areas) values (${buyer}::uuid, 'Ada', '08030000000', 'foot', 'Lagos', 'Yaba')`)), /row-level security/);
    await refused(asPublic((tx) => tx.select({ id: couriers.id }).from(couriers)), /permission denied/);
  });
  test("a new vehicle or number has to be approved again, a new area does not", async () => {
    await delivery.saveCourier(rider, { ...details, areas: "Surulere" });
    expect((await delivery.readCourier(rider))!.status).toBe("approved");
    await delivery.saveCourier(rider, { ...details, plate: "NEW456" });
    expect((await delivery.readCourier(rider))!.status).toBe("waiting");
    await delivery.saveCourier(rider, details);
  });
  test("a refusal gives its reason, and is written down", async () => {
    await delivery.decide(owner, otherId, "refused", "The number does not work");
    expect(await delivery.readCourier(other)).toMatchObject({ status: "refused", reason: "The number does not work" });
    const log = await asAdmin((tx) => tx.select().from(auditLog).where(eq(auditLog.action, "courier.refused")));
    expect(log.some((l) => l.actorId === owner)).toBe(true);
  });
  test("shops see approved people who are free, and never a phone number", async () => {
    const seen = () => asStore(shop, (tx) => delivery.listOffered(tx, "Lagos"));
    expect((await seen()).map((c) => c.id)).toContain(riderId);
    expect(JSON.stringify(await seen())).not.toContain(details.phone);
    await refused(asStore(shop, (tx) => tx.select({ phone: couriers.phone }).from(couriers)), /permission denied/);
    await refused(asCheckout(shop, "", (tx) => tx.select({ plate: couriers.plate }).from(couriers)), /permission denied/);
    await delivery.setAvailable(rider, false);
    expect((await seen()).map((c) => c.id)).not.toContain(riderId);
  });
});

describe("a delivery", () => {
  test("goes from asked to delivered, and shows the customer's details only while it is theirs", async () => {
    const o = await order();
    const { job } = await delivery.shopBooks(shop, o.id, booking());
    const asked = (await mine(job))!;
    expect(asked).toMatchObject({ status: "asked", shop: "Soup", to: "Ikeja", customer: "", customerPhone: "", note: "Ring twice" });
    expect(JSON.stringify(asked)).not.toMatch(/Hidden Close|Ada Private|08035556666/);
    expect(await delivery.stepJob(rider, job, "accept")).toBe("ok");
    expect(await mine(job)).toMatchObject({ status: "accepted", customer: "Ada Private", customerPhone: "08035556666", paid: false });
    expect((await mine(job))!.to).toContain("12 Hidden Close");
    const [row] = await asStore(shop, (tx) => tx.select().from(orders).where(eq(orders.id, o.id)));
    expect(row).toMatchObject({ riderName: details.name, riderPhone: details.phone });
    expect(await delivery.stepJob(rider, job, "collect")).toBe("not_ready");
    await set(o.id, { status: "ready" });
    expect(await delivery.stepJob(rider, job, "collect")).toBe("ok");
    // Pay on delivery: not delivered until the shop says the money is in.
    expect(await delivery.stepJob(rider, job, "deliver")).toBe("unpaid");
    await manage.confirmMoney({ storeId: shop, personId: owner, role: "owner" }, o.id);
    expect(await delivery.stepJob(rider, job, "deliver")).toBe("ok");
    const done = (await mine(job))!;
    expect(done.status).toBe("delivered");
    expect(JSON.stringify(done)).not.toMatch(/Hidden Close|Ada Private|08035556666/);
    const said = await asStore(shop, (tx) => tx.select().from(notices).where(eq(notices.orderId, o.id)));
    expect(said.map((n) => n.text).join()).toMatch(/has delivered/);
  });
  test("goods that must be paid for first are not collected before", async () => {
    const o = await order("shop", "transfer");
    const { job } = await delivery.shopBooks(shop, o.id, booking());
    await delivery.stepJob(rider, job, "accept");
    await set(o.id, { status: "ready" });
    expect(await delivery.stepJob(rider, job, "collect")).toBe("unpaid");
  });
  test("belongs to one person: nobody else sees it or moves it", async () => {
    const o = await order();
    const { job } = await delivery.shopBooks(shop, o.id, booking());
    expect(await mine(job, other)).toBeUndefined();
    for (const step of ["accept", "decline", "collect", "deliver"] as const) expect(await delivery.stepJob(other, job, step)).toBe("gone");
    await refused(asPerson(rider, (tx) => tx.select().from(deliveryJobs)), /permission denied/);
    await refused(asStore(shop, (tx) => tx.execute(sql`select * from job_contact(${shop}::uuid, ${job}::uuid)`)), /permission denied/);
    await refused(asPerson(rider, (tx) => tx.execute(sql`select * from job_contact(${shop}::uuid, ${job}::uuid)`)), /permission denied/);
  });
  test("a shop cannot answer for the person, and can take a request back", async () => {
    const o = await order();
    const { job } = await delivery.shopBooks(shop, o.id, booking());
    await refused(asStore(shop, (tx) => tx.update(deliveryJobs).set({ status: "delivered" }).where(eq(deliveryJobs.id, job))), /Only the person delivering/);
    await expect(delivery.shopBooks(shop, o.id, { ...booking(), courier: otherId })).rejects.toThrow(/already been asked/);
    await expect(manage.nameRider({ storeId: shop, personId: owner, role: "owner" }, o.id, "Someone", "08030001111")).rejects.toThrow(/Take that request back/);
    await delivery.stepJob(rider, job, "accept");
    await delivery.shopTakesBack(shop, o.id);
    expect(await mine(job)).toBeUndefined();
    expect(await delivery.stepJob(rider, job, "collect")).toBe("changed");
    const [row] = await asStore(shop, (tx) => tx.select().from(orders).where(eq(orders.id, o.id)));
    expect(row!.riderName).toBe("");
    await delivery.shopBooks(shop, o.id, { ...booking(), courier: otherId });
  });
  test("cannot be given to someone who is not approved or not free", async () => {
    const o = await order();
    await delivery.setAvailable(rider, false);
    await expect(delivery.shopBooks(shop, o.id, booking())).rejects.toThrow(/not taking deliveries/);
    await delivery.setAvailable(rider, true);
    await delivery.decide(owner, riderId, "refused", "Complaints");
    await expect(delivery.shopBooks(shop, o.id, booking())).rejects.toThrow(/not taking deliveries/);
  });
  test("someone èki has stopped loses the customer's details and can only hand it back", async () => {
    const o = await order();
    const { job } = await delivery.shopBooks(shop, o.id, booking());
    await delivery.stepJob(rider, job, "accept");
    await set(o.id, { status: "ready" });
    await delivery.decide(owner, riderId, "refused", "Complaints");
    expect((await mine(job))!.customerPhone).toBe("");
    expect(await delivery.stepJob(rider, job, "collect")).toBe("waiting");
    expect(await delivery.stepJob(rider, job, "decline")).toBe("ok");
  });
  test("only the side that books the rider can ask", async () => {
    const [a, b] = [await order("shop"), await order("customer")];
    await expect(delivery.customerBooks(shop, a.key, { ...booking(), dropoff: "12 Hidden Close" })).rejects.toThrow(/not delivered by a rider you book/);
    await expect(delivery.shopBooks(shop, b.id, booking())).rejects.toThrow(/not delivered by a rider you book/);
    const { job } = await delivery.customerBooks(shop, b.key, { ...booking(), dropoff: "7 New Street" });
    // Another order's key reaches neither the request nor the right to take it back.
    expect(await asCheckout(shop, a.key, (tx) => tx.select().from(deliveryJobs).where(eq(deliveryJobs.id, job)))).toEqual([]);
    await expect(delivery.customerTakesBack(shop, a.key)).rejects.toThrow();
    await expect(delivery.shopTakesBack(shop, b.id)).rejects.toThrow();
    expect(await nameRider(shop, b.key, "Someone", "08030001111")).toBe(false);
    await delivery.stepJob(rider, job, "accept");
    expect((await mine(job))!.to).toBe("7 New Street");
    await delivery.customerTakesBack(shop, b.key);
  });
  test("ends with its order", async () => {
    const [a, b] = [await order(), await order()];
    const [first, second] = [(await delivery.shopBooks(shop, a.id, booking())).job, (await delivery.shopBooks(shop, b.id, booking())).job];
    await delivery.stepJob(rider, second, "accept");
    await manage.stopOrder({ storeId: shop, personId: owner, role: "owner" }, a.id, "No soup", true);
    await set(b.id, { status: "completed" });
    expect(await mine(first)).toBeUndefined();
    expect((await mine(second))!.status).toBe("delivered");
    expect(await delivery.stepJob(rider, first, "accept")).toBe("gone");
  });
  test("a practice shop cannot send real people out", async () => {
    const o = await order();
    await db.query("update stores set demo = true where id = $1", [shop]);
    await expect(delivery.shopBooks(shop, o.id, booking())).rejects.toThrow(/practice shop/);
    await db.query("update stores set demo = false where id = $1", [shop]);
  });
});
