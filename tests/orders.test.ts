// Orders, stock and money, run against real PostgreSQL. Paystack is a stand-in here: it answers the way its documentation says.
process.env.PAYSTACK_SECRET_KEY = "sk_test_standin";
process.env.TWO_STEP_SECRET ??= "t".repeat(64);
import { createHmac } from "node:crypto";
import { eq, sql } from "drizzle-orm";
import pg from "pg";
import { afterAll, afterEach, beforeAll, beforeEach, describe, expect, test, vi } from "vitest";
import { asAdmin, asCheckout, asStore } from "@/db/client";
import { customers, deliveryAreas, discounts, mails, notices, orders, payments, products, productVariants, refundRequests, refunds, stockMoves, storeProfiles, stores, storeSettings } from "@/db/schema";
import { deliverMail, forgetMail, tidyMail } from "@/modules/mail/outbox";
import { listMyOrders } from "@/modules/orders/mine";
import { tell, type Moment } from "@/modules/orders/messages";
import { gateway, gatewayFor } from "@/modules/payments/gateways";
import { askRefund, cancelByCustomer, claimTransfer, expireOrder, placeOrder, PriceChanged, quoteOrder, withCode, type Placing } from "@/modules/orders/checkout";
import { confirmMoney, declineRefund, listOrders, moveOrder, nameRider, stopOrder, writeRefund } from "@/modules/orders/manage";
import { isGenuine } from "@/modules/payments/paystack";
import { checkRefunds, closeOverdue, confirmPayment, saveMessage, sendRefund, startPayment } from "@/modules/payments/service";
import { lowStock, readFigures, readPeriod } from "@/modules/stores/figures";
import { addSheet, readProductSheet } from "@/modules/stores/import";
import { setStock, writeProduct } from "@/modules/stores/products";
import { createStore, setSlug } from "@/modules/stores/service";
import { acceptInvite, changeMember, invite, listTeam } from "@/modules/stores/team";

const db = new pg.Pool({ connectionString: process.env.DATABASE_URL });
const tag = crypto.randomUUID().slice(0, 8);
let shop = "", owner = "", ikeja = "", buyer = "";
const who = () => ({ storeId: shop, personId: owner, role: "owner" as const });
const newPerson = async (name: string) => {
  const email = `${name}-${tag}@example.com`;
  return { email, id: (await db.query(`insert into accounts."user" (name, email) values ($1, $2) returning id`, [name, email])).rows[0].id as string };
};
const add = (o: Partial<Parameters<typeof writeProduct>[3]> = {}) =>
  asStore(shop, (tx) => writeProduct(tx, { storeId: shop, personId: owner, currency: "NGN" }, null, { name: `Thing ${crypto.randomUUID().slice(0, 6)}`, description: "", priceMinor: 500_000, wasPriceMinor: null, section: "", featured: false, hidden: false, tags: [], options: [], variants: [], stock: 5, ...o }));
const order = (product: string, o: Partial<Placing> = {}) =>
  placeOrder({ storeId: shop, buyerId: buyer, attempt: crypto.randomUUID(), wanted: [{ product, variant: null, quantity: 1 }], method: "transfer", pickup: true, area: null, address: "", name: "Chidi Okafor", phone: "0803 555 1234", email: "chidi@example.com", note: "", code: "", expectedMinor: 500_000, visitor: null, ...o });
const read = async (key: string) => (await asStore(shop, (tx) => tx.select().from(orders).where(eq(orders.key, key))))[0]!;
const stockOf = async (id: string) => (await asStore(shop, (tx) => tx.select({ stock: products.stock }).from(products).where(eq(products.id, id))))[0]!.stock;

/** What the stand-in says about each payment and refund. */
const bank = { payments: new Map<string, object>(), refunds: new Map<string, { status: string; amount: number }>(), sent: [] as string[], down: false };
const post = { sent: [] as { once: string; to: string; subject: string; text: string }[], answer: 200 };
beforeAll(async () => {
  owner = (await newPerson("seller")).id;
  buyer = (await newPerson("buyer")).id;
  shop = await createStore(owner, { category: "fashion", country: "NG", name: "Orders" });
  ikeja = crypto.randomUUID();
  await asStore(shop, async (tx) => {
    await setSlug(tx, shop, owner, `orders-${tag}`);
    await tx.update(stores).set({ publishedAt: sql`now()` });
    await tx.insert(deliveryAreas).values({ id: ikeja, storeId: shop, name: "Ikeja", feeMinor: 150_000 });
    await tx.update(storeSettings).set({ pickup: true, payTransfer: true, payOnDelivery: true, payOnline: true, paystackSubaccount: "ACCT_test", bankName: "Bank", bankAccountNumber: "0123456789", bankAccountName: "Seller" });
  });
  vi.stubGlobal("fetch", async (input: string, init: RequestInit) => {
    if (bank.down) throw new Error("no network");
    const url = new URL(input);
    if (url.origin === "https://api.resend.com") {
      if (post.answer !== 200) return new Response(JSON.stringify({ message: "Not today" }), { status: post.answer });
      const { to, subject, text } = JSON.parse(String(init.body));
      post.sent.push({ once: new Headers(init.headers).get("idempotency-key")!, to: to[0], subject, text });
      return new Response(JSON.stringify({ id: `sent-${post.sent.length}` }));
    }
    expect(url.origin).toBe("https://api.paystack.co");
    const body = init.body ? JSON.parse(String(init.body)) : {};
    const say = (data: unknown, status = 200) => new Response(JSON.stringify({ status: status === 200, message: status === 200 ? "ok" : "Transaction reference not found", data }), { status });
    if (url.pathname === "/transaction/initialize") return say({ authorization_url: `https://checkout.paystack.com/${body.reference}` });
    if (url.pathname.startsWith("/transaction/verify/")) { const found = bank.payments.get(decodeURIComponent(url.pathname.split("/").pop()!)); return found ? say(found) : say(null, 404); }
    if (url.pathname === "/refund" && init.method === "POST") { bank.sent.push(body.reference); const made = { id: 1, status: "pending", amount: body.amount }; bank.refunds.set(body.reference, made); return say(made); }
    if (url.pathname === "/refund") { const made = bank.refunds.get(url.searchParams.get("reference")!); return say(made ? [made] : []); }
    throw new Error(`Nothing stands in for ${url.pathname}`);
  });
});
beforeEach(() => { bank.down = false; });
afterAll(() => db.end());

const online = async (product: string, o: Partial<Placing> = {}) => {
  const placed = await order(product, { method: "paystack", ...o });
  const go = await startPayment(shop, placed.key);
  expect(go).toBe(`https://checkout.paystack.com/${placed.reference}`);
  return { key: placed.key, reference: placed.reference! };
};
const paid = (reference: string, o: object = {}) => bank.payments.set(reference, { id: 77, status: "success", reference, amount: 500_000, currency: "NGN", channel: "card", fees: 17_500, paid_at: null, ...o });
const runOut = (key: string) => db.query("update orders set hold_until = now() - interval '1 minute' where key = $1", [key]);

test("ten wrong discount codes in an hour are enough, and good ones never count", async () => {
  const thing = await add();
  const person = (await newPerson("guesser")).id;
  await asStore(shop, (tx) => tx.insert(discounts).values({ id: crypto.randomUUID(), storeId: shop, code: "RIGHT5", kind: "percent", value: 5 }));
  const quote = (code: string, by = person) => withCode(by, code, () => quoteOrder(shop, [{ product: thing, variant: null, quantity: 1 }], null, code));
  for (let i = 0; i < 12; i++) expect((await quote("RIGHT5")).discountMinor).toBe(25_000);
  const said = (await Promise.allSettled(Array.from({ length: 14 }, (_, i) => quote(`WRONG${i}`)))).map((r) => (r as PromiseRejectedResult).reason.message as string);
  expect(said.filter((m) => /not valid/.test(m))).toHaveLength(10);
  expect(said.filter((m) => /Too many codes/.test(m))).toHaveLength(4);
  await expect(quote("RIGHT5"), "a right guess is no longer confirmed either").rejects.toThrow(/Too many codes/);
  expect((await quote("")).totalMinor, "they can still buy").toBe(500_000);
  expect((await quote("RIGHT5", buyer)).discountMinor, "nobody else is affected").toBe(25_000);
});

describe("placing an order", () => {
  test("records what was bought, takes the stock and numbers the order", async () => {
    const id = await add({ name: "Ankara gown", stock: 5 });
    const { key } = await order(id, { wanted: [{ product: id, variant: null, quantity: 2 }], pickup: false, area: ikeja, address: "12 Allen Avenue", expectedMinor: 1_150_000 });
    const o = await read(key);
    expect(o).toMatchObject({ status: "new", payment: "unpaid", subtotalMinor: 1_000_000, deliveryMinor: 150_000, totalMinor: 1_150_000, area: "Ikeja" });
    expect(o.number).toBeGreaterThanOrEqual(1001);
    expect(await stockOf(id)).toBe(3);
  });
  test("two buyers and one last item: one gets it, and nothing goes below zero", async () => {
    const id = await add({ stock: 1 });
    const tries = await Promise.allSettled(Array.from({ length: 8 }, () => order(id)));
    expect(tries.filter((t) => t.status === "fulfilled")).toHaveLength(1);
    expect(await stockOf(id)).toBe(0);
  });
  test("the last one of a size sells once, and the product's total follows", async () => {
    const id = await add({ options: ["Size"], variants: [{ choices: ["Small"], priceMinor: null, stock: 1 }, { choices: ["Large"], priceMinor: 700_000, stock: 4 }] });
    const sizes = await asStore(shop, (tx) => tx.select().from(productVariants).where(eq(productVariants.productId, id)));
    const small = sizes.find((v) => v.choices[0] === "Small")!.id;
    const tries = await Promise.allSettled([1, 2, 3].map(() => order(id, { wanted: [{ product: id, variant: small, quantity: 1 }] })));
    expect(tries.filter((t) => t.status === "fulfilled")).toHaveLength(1);
    expect(await stockOf(id)).toBe(4);
    await expect(order(id)).rejects.toThrow(/Choose your size/);
  });
  test("two bags with the same things in a different order do not jam", async () => {
    const [x, y] = [await add({ stock: 50 }), await add({ stock: 50 })];
    const bag = (ids: string[]) => order(x, { wanted: ids.map((product) => ({ product, variant: null, quantity: 1 })), expectedMinor: 1_000_000 });
    await Promise.all(Array.from({ length: 10 }, (_, i) => bag(i % 2 ? [x, y] : [y, x])));
    expect([await stockOf(x), await stockOf(y)]).toEqual([40, 40]);
  });
  test("tapping twice makes one order", async () => {
    const id = await add({ stock: 5 });
    const attempt = crypto.randomUUID();
    const tries = await Promise.all([1, 2, 3, 4].map(() => order(id, { attempt })));
    expect(new Set(tries.map((t) => t.key)).size).toBe(1);
    expect(await stockOf(id)).toBe(4);
  });
  test("a price the browser made up is refused", async () => {
    const id = await add();
    await expect(order(id, { expectedMinor: 100 })).rejects.toThrow(PriceChanged);
    expect(await stockOf(id)).toBe(5);
  });
  test("hidden, deleted and other shops' products cannot be bought", async () => {
    await expect(order(await add({ hidden: true }))).rejects.toThrow(/no longer sold/);
    await expect(order(crypto.randomUUID())).rejects.toThrow(/no longer sold/);
  });
  test("a closed shop takes no orders", async () => {
    const id = await add();
    await asStore(shop, (tx) => tx.update(stores).set({ publishedAt: null }));
    await expect(order(id)).rejects.toThrow(/closed/);
    await asStore(shop, (tx) => tx.update(stores).set({ publishedAt: sql`now()` }));
  });
  test("a flood of orders from one place stops", async () => {
    const id = await add({ stock: null });
    for (let i = 0; i < 20; i++) await order(id, { visitor: "same" });
    await expect(order(id, { visitor: "same" })).rejects.toThrow(/Too many orders/);
  });
  test("the same phone, written two ways, is one customer", async () => {
    const id = await add({ stock: null });
    const a = await read((await order(id, { phone: "0809 000 1111" })).key);
    const b = await read((await order(id, { phone: "+234 809 000 1111", name: "C. Okafor" })).key);
    expect(a.customerId).toBe(b.customerId);
    expect(await asStore(shop, (tx) => tx.select().from(customers).where(eq(customers.id, a.customerId!)))).toHaveLength(1);
  });
});

describe("discount codes", () => {
  test("take the right amount off, and a last use goes to one person", async () => {
    const id = await add({ stock: null });
    await asStore(shop, (tx) => tx.insert(discounts).values([
      { id: crypto.randomUUID(), storeId: shop, code: "TEN", kind: "percent", value: 10, maxUses: 1 },
      { id: crypto.randomUUID(), storeId: shop, code: "BIG", kind: "amount", value: 9_000_000 },
      { id: crypto.randomUUID(), storeId: shop, code: "OVER", kind: "percent", value: 10, endsAt: sql`now() - interval '1 minute'` as never },
      { id: crypto.randomUUID(), storeId: shop, code: "MIN", kind: "percent", value: 10, minMinor: 600_000 },
    ]));
    const quote = (code: string) => quoteOrder(shop, [{ product: id, variant: null, quantity: 1 }], ikeja, code);
    expect(await quote("ten")).toMatchObject({ discountMinor: 50_000, totalMinor: 600_000 });
    expect(await quote("BIG")).toMatchObject({ discountMinor: 500_000, totalMinor: 150_000 });
    await expect(quote("OVER")).rejects.toThrow(/not valid/);
    await expect(quote("MIN")).rejects.toThrow(/or more/);
    const tries = await Promise.allSettled([1, 2, 3].map(() => order(id, { code: "TEN", expectedMinor: 450_000 })));
    const won = tries.filter((t) => t.status === "fulfilled");
    expect(won).toHaveLength(1);
    // Cancelling gives the use back.
    await cancelByCustomer(shop, won[0]!.value.key);
    expect((await asStore(shop, (tx) => tx.select().from(discounts).where(eq(discounts.code, "TEN"))))[0]!.uses).toBe(0);
  });
});

describe("paying online", () => {
  test("only Paystack's own answer marks an order paid, and only once", async () => {
    const id = await add();
    const { key, reference } = await online(id);
    expect(await confirmPayment(reference)).toBe("waiting");
    expect((await read(key)).status).toBe("waiting");
    paid(reference);
    const all = await Promise.all([1, 2, 3, 4].map(() => confirmPayment(reference)));
    expect(all.filter((r) => r === "paid")).toHaveLength(1);
    expect(await read(key)).toMatchObject({ status: "new", payment: "paid", holdUntil: null });
    expect(await stockOf(id)).toBe(4);
  });
  test.each([["a smaller amount", { amount: 100 }], ["another currency", { currency: "GHS" }]])("%s is held for checking, not accepted", async (_, wrong) => {
    const { key, reference } = await online(await add());
    paid(reference, wrong);
    expect(await confirmPayment(reference)).toBe("review");
    const o = await read(key);
    expect(o.payment).toBe("unpaid");
    expect((await asStore(shop, (tx) => tx.select().from(notices).where(eq(notices.orderId, o.id)))).map((n) => n.kind)).toContain("problem");
  });
  test("an unpaid order gives its goods back", async () => {
    const id = await add({ stock: 1 });
    const { key } = await online(id);
    await expireOrder(shop, key);
    expect((await read(key)).status, "its time is not up").toBe("waiting");
    await runOut(key);
    await Promise.all([expireOrder(shop, key), expireOrder(shop, key)]);
    expect((await read(key)).status).toBe("expired");
    expect(await stockOf(id)).toBe(1);
  });
  test("a late payment is honoured while the goods are there", async () => {
    const id = await add({ stock: 1 });
    const { key, reference } = await online(id);
    await runOut(key);
    await expireOrder(shop, key);
    paid(reference);
    expect(await confirmPayment(reference)).toBe("paid");
    expect(await read(key)).toMatchObject({ status: "new", payment: "paid" });
    expect(await stockOf(id)).toBe(0);
  });
  test("a late payment for goods that have gone asks the shop to refund", async () => {
    const id = await add({ stock: 1 });
    const { key, reference } = await online(id);
    await runOut(key);
    await expireOrder(shop, key);
    await order(id);
    paid(reference);
    await confirmPayment(reference);
    const o = await read(key);
    expect(o).toMatchObject({ status: "expired", payment: "paid" });
    expect((await asStore(shop, (tx) => tx.select().from(notices).where(eq(notices.orderId, o.id)))).at(-1)!.text).toMatch(/after it closed/);
    expect(await stockOf(id)).toBe(0);
  });
  test("when Paystack is down, no one is charged and the goods go back", async () => {
    const id = await add();
    const { key } = await order(id, { method: "paystack" });
    bank.down = true;
    const log = vi.spyOn(console, "error").mockImplementation(() => {});
    await expect(startPayment(shop, key)).rejects.toThrow(/not working right now/);
    log.mockRestore();
    expect((await read(key)).status).toBe("cancelled");
    expect(await stockOf(id)).toBe(5);
  });
});

describe("Paystack's messages", () => {
  const body = Buffer.from(JSON.stringify({ event: "charge.success", data: { reference: "eki-x" } }));
  const old = (b: Buffer, key = "sk_test_standin") => new Headers({ "x-paystack-signature": createHmac("sha512", key).update(b).digest("hex") });
  test("only signed ones count", () => {
    expect(isGenuine(body, old(body))).toBe(true);
    expect(isGenuine(body, old(body, "sk_test_wrong"))).toBe(false);
    expect(isGenuine(Buffer.concat([body, Buffer.from(" ")]), old(body))).toBe(false);
    expect(isGenuine(body, new Headers())).toBe(false);
    expect(isGenuine(body, new Headers({ "x-paystack-signature": "00" }))).toBe(false);
  });
  test("the newer signature also has to be recent", () => {
    process.env.PAYSTACK_WEBHOOK_SECRET = "whsec_test";
    const now = Date.now(), t = Math.floor(now / 1000);
    const sign = (time: number) => new Headers({ "paystack-signature": `t=${time},v1=k1:${createHmac("sha512", "whsec_test").update(`${time}.`).update(body).digest("hex")}` });
    expect(isGenuine(body, sign(t), now)).toBe(true);
    expect(isGenuine(body, sign(t - 600), now)).toBe(false);
    // The older header is no way round it.
    expect(isGenuine(body, old(body), now)).toBe(false);
    delete process.env.PAYSTACK_WEBHOOK_SECRET;
  });
  test("one message is kept once", async () => {
    const once = Buffer.from(`{"id":"${tag}"}`);
    expect(await saveMessage(once, "charge.success", "eki-x")).toEqual(expect.any(Number));
    expect(await saveMessage(once, "charge.success", "eki-x")).toBeNull();
  });
});

describe("the company behind a payment", () => {
  test("is chosen by what the payment says, and money handed over has none", () => {
    expect(gatewayFor("paystack")).toBe(gateway);
    for (const none of ["cash", "transfer", "card", "manual", "constructor", "flutterwave"]) expect(gatewayFor(none)).toBeNull();
  });
  test("a payment page that is not the company's own is never opened", async () => {
    const { key } = await order(await add(), { method: "paystack" });
    const spy = vi.spyOn(globalThis, "fetch").mockResolvedValue(new Response(JSON.stringify({ status: true, message: "ok", data: { authorization_url: "https://paystack.com.example.net/pay" } })));
    const log = vi.spyOn(console, "error").mockImplementation(() => {});
    await expect(startPayment(shop, key)).rejects.toThrow(/not working right now/);
    spy.mockRestore();
    log.mockRestore();
  });
});

describe("saying no, and giving money back", () => {
  test("turning down a new order is not the same as cancelling one", async () => {
    const thing = await add();
    const [fresh, begun] = [await order(thing), await order(thing)];
    const a = await read(fresh.key), b = await read(begun.key);
    await moveOrder(who(), b.id, "new");
    expect((await stopOrder(who(), a.id, "We have none left", true)).declined).toBe(true);
    expect((await stopOrder(who(), b.id, "The van broke down", true)).declined).toBe(false);
    expect([await read(fresh.key), await read(begun.key)].map((o) => [o.status, o.declined])).toEqual([["cancelled", true], ["cancelled", false]]);
    expect(await stockOf(thing)).toBe(5);
    const mine = await listMyOrders(buyer);
    expect(mine.find((o) => o.key === fresh.key)!.declined).toBe(true);
    await expect(db.query("update orders set declined = true where key = $1", [(await order(thing)).key])).rejects.toThrow(/check constraint/);
  });
  const bought = async () => {
    const { key } = await order(await add());
    const { id } = await read(key);
    await confirmMoney(who(), id);
    return { key, id };
  };
  test("a customer asks once at a time, and only for money the shop has", async () => {
    const unpaid = await order(await add());
    expect(await askRefund(shop, unpaid.key, "Please refund")).toBe(false);
    const { key, id } = await bought();
    const tries = await Promise.all([1, 2, 3].map(() => askRefund(shop, key, "It is torn")));
    expect(tries.filter(Boolean)).toHaveLength(1);
    const { rows } = await asStore(shop, (tx) => listOrders(tx, "refunds", "", 1, true));
    expect(rows.map((o) => o.id)).toContain(id);
    expect((await listMyOrders(buyer)).find((o) => o.key === key)!.asked).toBe(true);
    expect((await asStore(shop, (tx) => tx.select().from(notices).where(eq(notices.orderId, id)))).map((n) => n.text).join("\n")).toMatch(/asks for a refund/);
  });
  test("only an owner or administrator answers, once, and three requests are the most", async () => {
    const { key, id } = await bought();
    for (let i = 0; i < 3; i++) {
      expect(await askRefund(shop, key, "It is torn")).toBe(true);
      await expect(declineRefund({ ...who(), role: "order_manager" }, id, "No, sorry")).rejects.toThrow(/Ask an owner/);
      expect(await declineRefund(who(), id, "It was sold as seen")).toBe(key);
      await expect(declineRefund(who(), id, "Again")).rejects.toThrow(/already been answered/);
    }
    expect(await askRefund(shop, key, "Fourth time")).toBe(false);
  });
  test("making the refund answers the request, and a full one leaves nothing to ask for", async () => {
    const { key, id } = await bought();
    await askRefund(shop, key, "It is torn");
    await writeRefund(who(), id, 200_000, "Half back");
    expect((await asStore(shop, (tx) => tx.select().from(refundRequests).where(eq(refundRequests.orderId, id)))).map((r) => r.status)).toEqual(["refunded"]);
    expect(await askRefund(shop, key, "The rest too")).toBe(true);
    await writeRefund(who(), id, 300_000, "All back");
    expect(await askRefund(shop, key, "More")).toBe(false);
  });
});

describe("emails", () => {
  const all = (orderId: string) => asCheckout("", "", (tx) => tx.select().from(mails).where(eq(mails.orderId, orderId)).orderBy(mails.createdAt, mails.subject));
  const change = async (orderId: string, o: object) => { const [row] = await all(orderId); await asAdmin((tx) => tx.update(mails).set(o).where(eq(mails.id, row!.id))); };
  const due = (orderId: string) => change(orderId, { nextAt: sql`now()` });
  const quiet = async <T>(work: () => Promise<T>) => { const log = vi.spyOn(console, "error").mockImplementation(() => {}); try { return await work(); } finally { log.mockRestore(); } };
  beforeAll(async () => {
    await asStore(shop, (tx) => tx.update(storeProfiles).set({ email: `shop-${tag}@example.com` }));
  });
  beforeEach(() => { process.env.RESEND_API_KEY = "re_standin"; post.answer = 200; post.sent = []; });
  afterEach(() => { delete process.env.RESEND_API_KEY; });

  test("with email off, nothing is kept to go out later", async () => {
    delete process.env.RESEND_API_KEY;
    const { key } = await order(await add());
    await tell(shop, key, "placed");
    expect(await all((await read(key)).id)).toEqual([]);
  });
  test("the same news goes out once, however many times it is announced", async () => {
    const { key } = await order(await add());
    await Promise.all([1, 2, 3].map(() => tell(shop, key, "placed")));
    expect(post.sent.map((m) => m.to).sort()).toEqual(["chidi@example.com", `shop-${tag}@example.com`]);
    const rows = await all((await read(key)).id);
    expect(rows.map((r) => r.status)).toEqual(["sent", "sent"]);
    expect(rows.every((r) => r.linkUrl === null && r.lines.length === 0), "what was said is not kept").toBe(true);
  });
  test("one that fails is tried again later, under the same name, and never by two at once", async () => {
    const { key } = await order(await add());
    const { id } = await read(key);
    post.answer = 503;
    await quiet(() => tell(shop, key, "accepted"));
    let [row] = await all(id);
    expect(row).toMatchObject({ status: "waiting", tries: 1, problem: "503: Not today" });
    expect(+row!.nextAt).toBeGreaterThan(Date.now() + 60_000);
    post.answer = 200;
    await deliverMail([row!.id]);
    expect(post.sent, "not before its time").toEqual([]);
    await due(id);
    await Promise.all([1, 2, 3].map(() => deliverMail([row!.id])));
    expect(post.sent.map((m) => m.once)).toEqual([row!.id]);
    [row] = await all(id);
    expect(row).toMatchObject({ status: "sent", tries: 2, problem: "" });
  });
  test("an address that is refused is not tried again, and a wrong key is", async () => {
    const states = [];
    for (const answer of [422, 401]) {
      const { key } = await order(await add());
      post.answer = answer;
      await quiet(() => tell(shop, key, "accepted"));
      states.push((await all((await read(key)).id))[0]!.status);
    }
    expect(states).toEqual(["failed", "waiting"]);
  });
  test("it gives up in the end, and old news is not sent late", async () => {
    const [tired, old] = [await read((await order(await add())).key), await read((await order(await add())).key)];
    post.answer = 503;
    await quiet(() => Promise.all([tell(shop, tired.key, "accepted"), tell(shop, old.key, "accepted")]));
    for (let i = 0; i < 7; i++) { await due(tired.id); await quiet(async () => deliverMail([(await all(tired.id))[0]!.id])); }
    expect((await all(tired.id))[0]).toMatchObject({ status: "failed", tries: 8 });
    await change(old.id, { createdAt: sql`now() - interval '4 days'` });
    await tidyMail();
    expect((await all(old.id))[0]!.status).toBe("failed");
    await change(old.id, { createdAt: sql`now() - interval '31 days'` });
    await tidyMail();
    expect(await all(old.id)).toEqual([]);
  });
  test("every kind of news has words, or is left out on purpose", async () => {
    const { key } = await order(await add(), { pickup: false, area: ikeja, address: "1 Allen Avenue", expectedMinor: 650_000 });
    const { id } = await read(key);
    await confirmMoney(who(), id);
    for (const from of ["new", "accepted", "preparing"]) await moveOrder(who(), id, from);
    await nameRider(who(), id, "Musa Bello", "0803 000 1111");
    await tell(shop, key, "rider");
    expect(post.sent, "the rider's name waits for the order to leave").toEqual([]);
    await moveOrder(who(), id, "ready");
    await askRefund(shop, key, "It is torn");
    const to: Record<string, string[]> = {};
    for (const moment of ["paid", "sent", "rider", "review", "completed", "refund_asked", "refund_declined", "refunded"] satisfies Moment[]) {
      post.sent = [];
      await tell(shop, key, moment);
      to[moment] = post.sent.map((m) => (m.to.startsWith("shop-") ? "shop" : "customer")).sort();
      for (const m of post.sent) expect(m.text).not.toMatch(/undefined|null|NaN/);
      if (moment === "sent" || moment === "rider") expect(post.sent[0]!.text).toContain("Musa Bello");
    }
    expect(to).toEqual({ paid: ["customer"], sent: ["customer"], rider: ["customer"], review: ["customer", "shop"], completed: ["customer"], refund_asked: ["customer", "shop"], refund_declined: ["customer"], refunded: ["customer"] });
  });
  test("the customer hears when an unpaid order closes, and when their money came too late", async () => {
    const id = await add({ stock: 1 });
    const { key, reference } = await online(id);
    await runOut(key);
    await closeOverdue(shop);
    expect(post.sent.map((m) => m.subject)).toEqual([expect.stringMatching(/has closed$/)]);
    await order(id);
    post.sent = [];
    paid(reference);
    await confirmPayment(reference);
    expect(post.sent.map((m) => m.subject).sort()).toEqual([expect.stringMatching(/was paid after it closed$/), expect.stringMatching(/came late$/)]);
  });
  test("a shop that turned emails off sends none, and removing a customer removes theirs", async () => {
    const { key } = await order(await add());
    const { id } = await read(key);
    await tell(shop, key, "accepted");
    expect(await all(id)).toHaveLength(1);
    await forgetMail([id]);
    expect(await all(id)).toEqual([]);
    await asStore(shop, (tx) => tx.update(storeSettings).set({ emailCustomers: false, emailOrders: false }));
    await tell(shop, key, "placed");
    expect(await all(id)).toEqual([]);
    await asStore(shop, (tx) => tx.update(storeSettings).set({ emailCustomers: true, emailOrders: true }));
  });
});

describe("running an order", () => {
  test("goods for a bank transfer never leave before the money is confirmed", async () => {
    const { key } = await order(await add(), { pickup: false, area: ikeja, address: "1 Allen Avenue", expectedMinor: 650_000 });
    const { id } = await read(key);
    for (const from of ["new", "accepted", "preparing"]) await moveOrder(who(), id, from);
    await expect(moveOrder(who(), id, "ready")).rejects.toThrow(/Confirm the payment before you send/);
    await claimTransfer(shop, key);
    await expect(moveOrder(who(), id, "ready"), "the customer saying so is not enough").rejects.toThrow(/Confirm the payment/);
    expect((await read(key)).status).toBe("ready");
    await confirmMoney(who(), id);
    await moveOrder(who(), id, "ready");
    expect((await read(key)).status).toBe("sent");
  });
  test("an accepted order that is never paid gives its goods back, unless work has started", async () => {
    const thing = await add();
    const [idle, busy] = [await order(thing), await order(thing)];
    for (const { key } of [idle, busy]) await moveOrder(who(), (await read(key)).id, "new");
    expect((await read(idle.key)).holdUntil, "the clock keeps running").not.toBeNull();
    await moveOrder(who(), (await read(busy.key)).id, "accepted");
    expect((await read(busy.key)).holdUntil).toBeNull();
    await runOut(idle.key);
    await expireOrder(shop, idle.key);
    await expireOrder(shop, busy.key);
    expect([(await read(idle.key)).status, (await read(busy.key)).status]).toEqual(["expired", "preparing"]);
    expect(await stockOf(thing)).toBe(4);
  });
  test("goes one step at a time, and two people pressing at once move it once", async () => {
    const { key } = await order(await add());
    const { id } = await read(key);
    const tries = await Promise.allSettled([moveOrder(who(), id, "new"), moveOrder(who(), id, "new")]);
    expect(tries.map((t) => t.status).sort()).toEqual(["fulfilled", "rejected"]);
    for (const from of ["accepted", "preparing"]) await moveOrder(who(), id, from);
    await expect(moveOrder(who(), id, "ready")).rejects.toThrow(/Confirm the payment/);
    await claimTransfer(shop, key);
    await confirmMoney(who(), id);
    await expect(confirmMoney(who(), id)).rejects.toThrow(/already marked/);
    await moveOrder(who(), id, "ready");
    expect(await read(key)).toMatchObject({ status: "completed", payment: "paid", holding: false });
    await expect(moveOrder(who(), id, "completed")).rejects.toThrow();
  });
  test("pay on delivery is recorded as money when it is handed over", async () => {
    const { key } = await order(await add(), { method: "delivery" });
    const { id } = await read(key);
    for (const from of ["new", "accepted", "preparing", "ready"]) await moveOrder(who(), id, from);
    expect(await read(key)).toMatchObject({ status: "completed", payment: "paid" });
    expect((await asStore(shop, (tx) => tx.select().from(payments).where(eq(payments.orderId, id)))).map((p) => [p.provider, p.status])).toEqual([["cash", "paid"]]);
  });
  test("once work starts, cancelling needs a manager", async () => {
    const thing = await add();
    const { key } = await order(thing);
    const { id } = await read(key);
    await moveOrder(who(), id, "new");
    await moveOrder(who(), id, "accepted");
    await expect(stopOrder({ ...who(), role: "order_manager" }, id, "no", true)).rejects.toThrow(/owner or administrator/);
    await stopOrder(who(), id, "Torn in the workshop", false);
    expect((await read(key)).status).toBe("cancelled");
    expect(await stockOf(thing), "not put back").toBe(4);
  });
  test("a customer cannot cancel once the shop has started", async () => {
    const { key } = await order(await add());
    await moveOrder(who(), (await read(key)).id, "new");
    expect(await cancelByCustomer(shop, key)).toBe(false);
  });
});

describe("refunds", () => {
  test("never add up to more than was paid, even at the same moment", async () => {
    const { key, reference } = await online(await add());
    paid(reference);
    await confirmPayment(reference);
    const { id } = await read(key);
    await expect(writeRefund({ ...who(), role: "sales_manager" }, id, 1, "")).rejects.toThrow(/owner or administrator/);
    const tries = await Promise.allSettled([1, 2, 3].map(() => writeRefund(who(), id, 300_000, "Damaged")));
    const made = tries.filter((t) => t.status === "fulfilled");
    expect(made).toHaveLength(1);
    const { refundId } = made[0]!.value;
    await sendRefund(shop, refundId!);
    expect(bank.sent.filter((r) => r === `refund-${refundId}`)).toHaveLength(1);
    expect((await read(key)).refundedMinor).toBe(300_000);
    // Paystack says it failed, so the money is still the customer's to have.
    bank.refunds.get(`refund-${refundId}`)!.status = "failed";
    await checkRefunds(reference);
    expect((await read(key)).refundedMinor).toBe(0);
    expect((await asStore(shop, (tx) => tx.select().from(refunds).where(eq(refunds.id, refundId!))))[0]!.status).toBe("failed");
  });
  test("goods come back into stock once, when the seller says so", async () => {
    const [counted, uncounted] = [await add(), await add({ stock: null })];
    const { key } = await order(counted, { wanted: [{ product: counted, variant: null, quantity: 2 }, { product: uncounted, variant: null, quantity: 1 }], method: "delivery", expectedMinor: 1_500_000 });
    const { id } = await read(key);
    for (const from of ["new", "accepted", "preparing"]) await moveOrder(who(), id, from);
    await confirmMoney(who(), id);
    await writeRefund(who(), id, 100, "Late", true);
    expect(await stockOf(counted), "still being worked on").toBe(3);
    await moveOrder(who(), id, "ready");
    await writeRefund(who(), id, 100, "Scratched");
    expect(await stockOf(counted), "not asked to").toBe(3);
    await Promise.all([writeRefund(who(), id, 100, "Sent back", true), writeRefund(who(), id, 100, "Sent back", true)]);
    expect([await stockOf(counted), await stockOf(uncounted)]).toEqual([5, null]);
  });
  test("a refund that never reached Paystack is sent again under the same name", async () => {
    const { key, reference } = await online(await add());
    paid(reference);
    await confirmPayment(reference);
    const { refundId } = await writeRefund(who(), (await read(key)).id, 100_000, "");
    bank.down = true;
    expect(await sendRefund(shop, refundId!)).toBeNull();
    bank.down = false;
    await checkRefunds(reference);
    await checkRefunds(reference);
    expect(bank.sent.filter((r) => r === `refund-${refundId}`)).toHaveLength(1);
  });
});

describe("products and stock", () => {
  test("a sale made while the seller was typing is not lost", async () => {
    const id = await add({ stock: 5 });
    await order(id);
    const change = (from: number, to: number) => asStore(shop, (tx) => setStock(tx, { storeId: shop, personId: owner }, [{ product: id, variant: null, from, to }]));
    expect(await change(5, 10)).toBe(1);
    expect(await stockOf(id)).toBe(4);
    expect(await change(4, 10)).toBe(0);
    expect(await stockOf(id)).toBe(10);
    const moves = await asStore(shop, (tx) => tx.select().from(stockMoves).where(eq(stockMoves.productId, id)).orderBy(stockMoves.id));
    expect(moves.map((m) => [m.why, m.change, m.after])).toEqual([["order", -1, 4], ["set", 6, 10]]);
  });
  test("saving a product keeps its sizes, and an order can still find one that was taken away", async () => {
    const sizes = (list: [string, number | null][]) => list.map(([c, stock]) => ({ choices: [c], priceMinor: null, stock }));
    const id = await add({ options: ["Size"], variants: sizes([["S", 2], ["M", 3]]) });
    const before = await asStore(shop, (tx) => tx.select().from(productVariants).where(eq(productVariants.productId, id)));
    const medium = before.find((v) => v.choices[0] === "M")!.id;
    const { key } = await order(id, { wanted: [{ product: id, variant: medium, quantity: 1 }] });
    const save = (options: string[], variants: ReturnType<typeof sizes>, stock: number | null = null) => asStore(shop, (tx) => writeProduct(tx, { storeId: shop, personId: owner, currency: "NGN" }, id, { name: "Shirt", description: "", priceMinor: 500_000, wasPriceMinor: null, section: "", featured: false, hidden: false, tags: [], options, variants, stock }));
    await save(["Size"], sizes([["S", 2], ["L", 7]]));
    expect(await stockOf(id)).toBe(9);
    await cancelByCustomer(shop, key);
    expect(await stockOf(id), "a size no longer sold does not count").toBe(9);
    // Back to a product that comes one way.
    await save([], [], 4);
    expect(await stockOf(id)).toBe(4);
    await order(id);
    expect(await stockOf(id)).toBe(3);
  });
  test("a spreadsheet adds all of its rows or none, and never the same one twice", async () => {
    const bad = readProductSheet("Name,Price\nGood,100\nBad,abc\n,5\n", 2);
    expect(bad).toMatchObject({ problems: [expect.stringMatching(/^Row 3, Bad/), expect.stringMatching(/^Row 4/)] });
    const good = readProductSheet(`Name;Price;Category;Qty;Tags\n"Bag; big ${tag}";₦4,500;Bags;3;"red, party"\nCap ${tag};1000;;;\n`, 2);
    if ("problems" in good) throw new Error(good.problems.join());
    expect(good.items[0]).toMatchObject({ name: `Bag; big ${tag}`, priceMinor: 450_000, section: "Bags", stock: 3, tags: ["red", "party"] });
    const send = () => asStore(shop, (tx) => addSheet(tx, { storeId: shop, personId: owner, currency: "NGN" }, good.items));
    expect(await send()).toEqual({ added: 2, skipped: 0 });
    expect(await send()).toEqual({ added: 0, skipped: 2 });
  });
  test("low stock counts each size on its own", async () => {
    const id = await add({ name: "Low one", options: ["Size"], variants: [{ choices: ["S"], priceMinor: null, stock: 0 }, { choices: ["M"], priceMinor: null, stock: 50 }] });
    expect((await asStore(shop, (tx) => lowStock(tx))).filter((r) => r.id === id)).toMatchObject([{ choices: "S", stock: 0 }]);
  });
});

test("sales add up from the orders themselves", async () => {
  const person = (await newPerson("figures")).id;
  const id = await createStore(person, { category: "fashion", country: "NG", name: "Figures" });
  const gown = crypto.randomUUID();
  await asStore(id, async (tx) => {
    await setSlug(tx, id, person, `figures-${tag}`);
    await tx.update(stores).set({ publishedAt: sql`now()` });
    await tx.update(storeSettings).set({ pickup: true, payOnDelivery: true });
    await tx.insert(products).values({ id: gown, storeId: id, name: "Gown", description: "", priceMinor: 1000, currency: "NGN" });
  });
  const mine = { storeId: id, personId: person, role: "owner" as const };
  const buy = async (quantity: number) => (await db.query("select id from orders where key = $1", [(await order(gown, { storeId: id, method: "delivery", wanted: [{ product: gown, variant: null, quantity }], expectedMinor: quantity * 1000 })).key])).rows[0].id as string;
  const [first, second, third] = [await buy(3), await buy(1), await buy(5)];
  await confirmMoney(mine, first);
  await confirmMoney(mine, second);
  await writeRefund(mine, second, 400, "");
  await stopOrder(mine, third, "No", true);
  // Half past midnight in Lagos is still the day before in London.
  await db.query("update orders set placed_at = '2026-03-10T23:30:00Z' where id = $1", [first]);
  await db.query("update orders set placed_at = '2026-03-12T09:00:00Z' where id = any($1)", [[second, third]]);
  const period = readPeriod({ days: "custom", from: "2026-03-11", to: "2026-03-12" }, "Africa/Lagos");
  const f = await asStore(id, (tx) => readFigures(tx, period, "Africa/Lagos"));
  expect(f).toMatchObject({ sales: 3600, refunded: 400, paid: 2, total: 3, cancelled: 1, pending: 2 });
  expect(f.days).toEqual([{ day: "2026-03-11", sales: 3000, orders: 1 }, { day: "2026-03-12", sales: 600, orders: 2 }]);
  expect(f.top).toMatchObject([{ name: "Gown", sold: 4, money: 4000 }]);
});

describe("the team", () => {
  test("an invitation works once, for the person it was sent to", async () => {
    const [ngozi, stranger] = [await newPerson("ngozi"), await newPerson("stranger")];
    const token = await invite(shop, owner, ngozi.email, "order_manager");
    await expect(acceptInvite(stranger, token)).rejects.toThrow(/different email/);
    expect(await acceptInvite(ngozi, token)).toBe(shop);
    await expect(acceptInvite(ngozi, token)).rejects.toThrow(/used or has run out/);
    expect((await asStore(shop, listTeam)).map((m) => m.role)).toEqual(["owner", "order_manager"]);
    await changeMember(shop, owner, ngozi.id, "sales_manager");
    await expect(changeMember(shop, ngozi.id, owner, "order_manager")).rejects.toThrow(/cannot be changed/);
    await expect(changeMember(shop, ngozi.id, ngozi.id, "administrator")).rejects.toThrow(/Someone else/);
    await changeMember(shop, owner, ngozi.id, null);
    expect(await asStore(shop, listTeam)).toHaveLength(1);
  });
  test("a newer invitation replaces the old one, and a late one is refused", async () => {
    const ada = await newPerson("late");
    const first = await invite(shop, owner, ada.email, "administrator");
    const second = await invite(shop, owner, ada.email, "order_manager");
    await expect(acceptInvite(ada, first)).rejects.toThrow(/run out/);
    await db.query("update store_invites set expires_at = now() - interval '1 minute' where email = $1", [ada.email]);
    await expect(acceptInvite(ada, second)).rejects.toThrow(/run out/);
  });
});
