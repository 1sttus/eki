// Appointments, the line, jobs and photo sessions, against real PostgreSQL.
process.env.TWO_STEP_SECRET ??= "t".repeat(64);
import { eq, sql } from "drizzle-orm";
import pg from "pg";
import sharp from "sharp";
import { afterAll, beforeAll, describe, expect, test } from "vitest";
import { asCheckout, asPublic, asStore } from "@/db/client";
import { orderFiles, orderMessages, orders, products, productVariants, stores } from "@/db/schema";
import { arrive, cancelByCustomer, checkoutOptions, moveByCustomer, orderForCustomer, placeOrder, type Placing } from "@/modules/orders/checkout";
import { getTimes, type Times } from "@/modules/orders/buy-actions";
import { readFile } from "@/modules/orders/files";
import { acceptWork, askChange, deliver, fileFor, holdFile, pickPicture, sendWords } from "@/modules/orders/jobs";
import { addWalkIn, confirmMoney, moveOrder, moveTime } from "@/modules/orders/manage";
import { readDiary } from "@/modules/orders/schedule";
import { dayIn } from "@/modules/orders/ways";
import { closeOverdue } from "@/modules/payments/service";
import { readProductForm, writeProduct } from "@/modules/stores/products";
import { createStore, setSlug, usualHours } from "@/modules/stores/service";

const db = new pg.Pool({ connectionString: process.env.DATABASE_URL });
const person = async (name: string) => (await db.query(`insert into accounts."user" (name, email) values ($1, $2) returning id`, [name, `${name}-${crypto.randomUUID()}@example.com`])).rows[0].id as string;
let owner = "", ada = "", bola = "", barber = "", studio = "";
const open = async (name: string, mainKind: string) => {
  const id = await createStore(owner, { category: "services", country: "NG", name, mainKind });
  await asStore(id, async (tx) => {
    await setSlug(tx, id, owner, `${name.toLowerCase()}-${crypto.randomUUID().slice(0, 8)}`);
    // Open day and night, so that the tests do not depend on when they run.
    await tx.update(stores).set({ publishedAt: sql`now()` });
    await tx.execute(sql`update store_profiles set hours = ${JSON.stringify(Array(7).fill(["00:00", "00:00"]))}::jsonb`);
    await tx.execute(sql`update store_settings set notice_minutes = 0`);
  });
  return id;
};
const form = (o: Record<string, string>) => readProductForm({ what: "service", name: "Thing", price: "5000", ...o }, 2);
const add = async (store: string, o: Record<string, string>) => {
  const read = form(o);
  if (!("input" in read)) throw new Error(JSON.stringify(read));
  return asStore(store, (tx) => writeProduct(tx, { storeId: store, personId: owner, currency: "NGN" }, null, read.input));
};
const variants = (store: string, product: string) => asStore(store, (tx) => tx.select().from(productVariants).where(eq(productVariants.productId, product)).orderBy(productVariants.sort));
const place = (storeId: string, buyerId: string, product: string, o: Partial<Placing> = {}, variant: string | null = null) =>
  placeOrder({ storeId, buyerId, attempt: crypto.randomUUID(), wanted: [{ product, variant, quantity: 1 }], method: "delivery", pickup: false, area: null, address: "", doneAt: "shop", name: "Ada", phone: "08035551234", email: "", note: "", code: "", expectedMinor: 500_000, visitor: null, ...o });
const read = async (store: string, key: string) => (await asStore(store, (tx) => tx.select().from(orders).where(eq(orders.key, key))))[0]!;
const seller = (storeId: string) => ({ storeId, personId: owner, role: "owner" as const });
const times = async (lines: object[], where: "shop" | "customer" | "online" = "shop") => (await getTimes(barber, lines, where)) as Times;
const slot = async (index: number, where: "shop" | "customer" = "shop") => (await times([{ product: haircut, variant: null, quantity: 1 }], where)).days[2]!.times[index]!.at;
let haircut = "", logo = "", shoot = "", basic = "", gold = "", session = "";
const answers = ["Mama's Kitchen", "Green"];

beforeAll(async () => {
  [owner, ada, bola] = await Promise.all([person("owner"), person("ada"), person("bola")]);
  barber = await open("Clippers", "barber");
  studio = await open("Studio", "graphic-design");
  haircut = await add(barber, { name: "Low cut", serviceAt: "either", style: "visit", minutes: "30" });
  logo = await add(studio, { name: "Logo", serviceAt: "online", style: "project", questions: "What is it called?\nWhich colours?", packages: JSON.stringify([{ name: "Basic", price: "5000", days: "3", revisions: "1", includes: "One idea\nPNG file" }, { name: "Premium", price: "20000", days: "7", revisions: "any", includes: "Three ideas" }]) });
  [basic, gold] = (await variants(studio, logo)).map((v) => v.id) as [string, string];
  shoot = await add(studio, { name: "Portrait session", serviceAt: "either", style: "shoot", packages: JSON.stringify([{ name: "Mini", price: "5000", minutes: "60", photos: "1", days: "2", revisions: "0", includes: "" }]) });
  session = (await variants(studio, shoot))[0]!.id;
});
afterAll(() => db.end());

describe("setting up a service", () => {
  test("the cheapest package is the price shoppers see", async () => {
    const [p] = await asStore(studio, (tx) => tx.select().from(products).where(eq(products.id, logo)));
    expect(p).toMatchObject({ priceMinor: 500_000, options: ["Package"], style: "project", questions: ["What is it called?", "Which colours?"] });
    expect(await variants(studio, logo)).toMatchObject([{ choices: ["Basic"], days: 3, revisions: 1, includes: ["One idea", "PNG file"] }, { choices: ["Premium"], priceMinor: 2_000_000, revisions: null }]);
  });
  test.each([
    ["how long a visit takes", { serviceAt: "shop", style: "visit", minutes: "" }, "minutes"],
    ["at least one package", { serviceAt: "online", style: "project" }, "packages"], ["when a package is ready", { serviceAt: "online", style: "project", packages: JSON.stringify([{ name: "A", price: "1", days: "", revisions: "1", includes: "" }]) }, "packages"],
    ["different names for packages", { serviceAt: "online", style: "project", packages: JSON.stringify([1, 2].map(() => ({ name: "A", price: "1", days: "1", revisions: "1", includes: "" }))) }, "packages"],
    ["how many pictures", { serviceAt: "shop", style: "shoot", packages: JSON.stringify([{ name: "A", price: "1", days: "1", revisions: "1", minutes: "60", photos: "", includes: "" }]) }, "packages"],
  ])("asks for %s", (_, o, field) => expect(form(o)).toHaveProperty(["fields", field]));
  test("a shop with no hours gets a usual week once", async () => {
    const id = await createStore(owner, { category: "services", country: "NG", name: "New" });
    expect(await asStore(id, (tx) => usualHours(tx, id))).toBe(true);
    expect(await asStore(id, (tx) => usualHours(tx, id))).toBe(false);
  });
});

describe("an appointment", () => {
  test("at a free time is booked at once, and nobody else can have it", async () => {
    const startsAt = await slot(4);
    const { key } = await place(barber, ada, haircut, { startsAt });
    expect(await read(barber, key)).toMatchObject({ status: "accepted", style: "visit", minutes: 30, chair: 1, startsAt: new Date(startsAt), bookedFor: dayIn("Africa/Lagos", 2) });
    await expect(place(barber, bola, haircut, { startsAt })).rejects.toThrow(/just been taken/);
    expect((await times([{ product: haircut, variant: null, quantity: 1 }])).days[2]!.times.map((t) => t.at)).not.toContain(startsAt);
  });
  test("two people asking for one time in the same moment: one gets it", async () => {
    const startsAt = await slot(10);
    const got = await Promise.allSettled([ada, bola, ada, bola].map((who) => place(barber, who, haircut, { startsAt })));
    expect(got.filter((g) => g.status === "fulfilled")).toHaveLength(1);
    for (const g of got) if (g.status === "rejected") expect(String(g.reason)).toMatch(/just been taken/);
  });
  test("a made-up time, a passed time and no time are refused", async () => {
    await expect(place(barber, ada, haircut, { startsAt: new Date(+new Date(await slot(12)) + 7 * 60_000).toISOString() })).rejects.toThrow(/just been taken/);
    await expect(place(barber, ada, haircut, { startsAt: new Date(Date.now() - 86_400_000).toISOString() })).rejects.toThrow(/just been taken/);
    await expect(place(barber, ada, haircut)).rejects.toThrow(/Choose a time/);
  });
  test("at the customer's place adds the shop's fee, takes its travel time, and waits for the shop to agree", async () => {
    await asStore(barber, (tx) => tx.execute(sql`update store_settings set visit_fee_minor = 200000, visit_places = 'Lekki'`));
    expect(await checkoutOptions(barber)).toMatchObject({ visitFeeMinor: 200_000, visitPlaces: "Lekki" });
    const startsAt = await slot(20, "customer");
    await expect(place(barber, bola, haircut, { startsAt, doneAt: "customer", address: "12 Admiralty Way" })).rejects.toThrow(/Prices have changed/);
    const { key } = await place(barber, bola, haircut, { startsAt, doneAt: "customer", address: "12 Admiralty Way", expectedMinor: 700_000 });
    const o = await read(barber, key);
    expect(o).toMatchObject({ status: "new", deliveryMinor: 200_000, travelMinutes: 30, address: "12 Admiralty Way" });
    // Half an hour before and after is taken as well.
    const free = (await times([{ product: haircut, variant: null, quantity: 1 }])).days[2]!.times.map((t) => +new Date(t.at) - +new Date(startsAt));
    expect(free.filter((d) => Math.abs(d) < 3_600_000)).toEqual([]);
    expect((await moveOrder(seller(barber), o.id, "new")).to).toBe("accepted");
  });
  test("can move to another free time, by either side, and gives the old one back", async () => {
    const [from, to, last] = [await slot(26), await slot(28), await slot(30)];
    const { key } = await place(barber, ada, haircut, { startsAt: from });
    await moveByCustomer(barber, key, to);
    expect((await read(barber, key)).startsAt).toEqual(new Date(to));
    expect(await slot(26)).toBe(from);
    const o = await read(barber, key);
    await moveTime(seller(barber), o.id, last);
    expect((await read(barber, key)).startsAt).toEqual(new Date(last));
    expect(await cancelByCustomer(barber, key)).toBe(true);
    await expect(moveByCustomer(barber, key, from)).rejects.toThrow(/no longer/);
  });
  test("on a call takes a slot, no travel and no place in the line, and the link goes between the two of them", async () => {
    const lesson = await add(barber, { name: "Clipper lesson", serviceAt: "online", style: "visit", minutes: "45" });
    const free = await times([{ product: lesson, variant: null, quantity: 1 }], "online");
    expect(free.line).toBeNull();
    const at = free.days[4]!.times[0]!.at;
    const { key } = await place(barber, ada, lesson, { doneAt: "online", startsAt: at, expectedMinor: 500_000 });
    const booked = await read(barber, key);
    expect(booked).toMatchObject({ status: "accepted", style: "visit", doneAt: "online", travelMinutes: 0, address: "" });
    await expect(place(barber, bola, lesson, { doneAt: "online", startsAt: at, expectedMinor: 500_000 })).rejects.toThrow(/just been taken/);
    await expect(place(barber, bola, lesson, { doneAt: "online", joinLine: true, expectedMinor: 500_000 })).rejects.toThrow(/Choose a time/);
    await sendWords({ by: "shop", storeId: barber, orderId: booked.id, personId: owner }, { body: "See you then", link: "https://meet.example.com/abc", files: [] });
    expect((await orderForCustomer(barber, key))!.work).toMatchObject([{ sender: "shop", link: "https://meet.example.com/abc" }]);
    // A visit in person has the shop's phone and address instead.
    const visit = await place(barber, ada, haircut, { startsAt: free.days[5]!.times[0]!.at });
    await expect(sendWords({ by: "customer", storeId: barber, key: visit.key }, { body: "Hello", link: "", files: [] })).rejects.toThrow(/could not be found/);
  });
  test("a photo session cannot be a call", () => expect(form({ serviceAt: "online", style: "shoot", packages: "[]" })).toMatchObject({ fields: { serviceAt: expect.any(String) } }));
  test("cannot share an order with goods", async () => {
    const cream = await asStore(barber, (tx) => writeProduct(tx, { storeId: barber, personId: owner, currency: "NGN" }, null, { name: "Cream", description: "", priceMinor: 100_000, wasPriceMinor: null, section: "", featured: false, hidden: false, tags: [], options: [], variants: [], stock: null }));
    await expect(place(barber, ada, haircut, { startsAt: await slot(12), wanted: [haircut, cream].map((product) => ({ product, variant: null, quantity: 1 })), expectedMinor: 600_000 })).rejects.toThrow(/two orders/);
  });
  test("one person cannot fill a shop's diary", async () => {
    const greedy = await person("greedy");
    const free = (await times([{ product: haircut, variant: null, quantity: 1 }])).days[4]!.times;
    for (let i = 0; i < 5; i++) await place(barber, greedy, haircut, { startsAt: free[i]!.at });
    await expect(place(barber, greedy, haircut, { startsAt: free[6]!.at })).rejects.toThrow(/already have 5/);
  });
});

describe("today's line", () => {
  let queue = "", trim = "";
  const lineTimes = async (lines: object[]) => (await getTimes(queue, lines, "shop")) as Times;
  beforeAll(async () => {
    queue = await open("Queue", "barber");
    trim = await add(queue, { name: "Trim", serviceAt: "shop", style: "visit", minutes: "30" });
    // Opened this hour and closes a day later, so nobody is turned away for coming late.
    const hour = `${new Intl.DateTimeFormat("en-GB", { timeZone: "Africa/Lagos", hour: "2-digit", hourCycle: "h23" }).format(new Date())}:00`;
    await asStore(queue, (tx) => tx.execute(sql`update store_profiles set hours = ${JSON.stringify(Array(7).fill([hour, hour]))}::jsonb`));
  });
  test("joins, arrives, is served and is done", async () => {
    const { key } = await place(queue, ada, trim, { joinLine: true, comingMinutes: 20 });
    expect(await read(queue, key)).toMatchObject({ status: "accepted", startsAt: null, lineAt: expect.any(Date), comingMinutes: 20 });
    await expect(place(queue, ada, trim, { joinLine: true })).rejects.toThrow(/already in this shop's line/);
    const second = await place(queue, bola, trim, { joinLine: true });
    const id = await addWalkIn(seller(queue), { product: trim, variant: null, name: "Emeka", phone: "" });
    expect((await lineTimes([{ product: trim, variant: null, quantity: 1 }])).line).toMatchObject({ open: true, ahead: 3 });
    expect(await arrive(queue, key)).toBe(true);
    expect(await arrive(queue, key)).toBe(false);
    const o = await read(queue, key);
    expect((await moveOrder(seller(queue), o.id, "accepted")).to).toBe("preparing");
    expect(await cancelByCustomer(queue, key)).toBe(false);
    expect((await moveOrder(seller(queue), o.id, "preparing")).to).toBe("completed");
    expect(await read(queue, key)).toMatchObject({ status: "completed", payment: "paid", startedAt: expect.any(Date), finishedAt: expect.any(Date) });
    expect(await cancelByCustomer(queue, second.key)).toBe(true);
    await moveOrder(seller(queue), id, "accepted");
    await moveOrder(seller(queue), id, "preparing");
    const [walk] = await asStore(queue, (tx) => tx.select().from(orders).where(eq(orders.id, id)));
    expect(walk).toMatchObject({ source: "counter", status: "completed", payment: "paid", buyerId: null });
    expect((await lineTimes([{ product: trim, variant: null, quantity: 1 }])).line).toMatchObject({ ahead: 0 });
  });
  test("whoever is still in it when the day ends is let go", async () => {
    const { key } = await place(queue, bola, trim, { joinLine: true });
    await db.query(`update orders set hold_until = now() - interval '1 minute' where key = $1`, [key]);
    await closeOverdue(queue);
    expect(await read(queue, key)).toMatchObject({ status: "cancelled" });
  });
  test("is closed when the shop says so", async () => {
    await asStore(queue, (tx) => tx.execute(sql`update store_settings set line_shut_on = ${dayIn("Africa/Lagos")}`));
    await expect(place(queue, bola, trim, { joinLine: true })).rejects.toThrow(/full for today/);
    await asStore(queue, (tx) => tx.execute(sql`update store_settings set line_shut_on = null`));
  });
  test("tells a visitor how busy it is, never who is there", async () => {
    const { key } = await place(queue, bola, trim, { joinLine: true });
    const rows = await asPublic(async (tx) => (await tx.execute(sql`select * from shop_diary(${queue}, now() - interval '1 day', now() + interval '9 days', '')`)).rows);
    expect(rows.length).toBeGreaterThan(0);
    expect(Object.keys(rows[0]!).sort()).toEqual(["arrived", "chair", "line_at", "mine", "minutes", "started_at", "starts_at", "travel_minutes"]);
    expect(rows.some((r) => r.mine)).toBe(false);
    const mine = await asCheckout(queue, key, (tx) => readDiary(tx, queue, key));
    expect(mine!.entries.filter((e) => e.mine)).toHaveLength(1);
    await cancelByCustomer(queue, key);
  });
});

const picture = async (name = "logo.png") => new File([new Uint8Array(await sharp({ create: { width: 900, height: 600, channels: 3, background: "#0a5" } }).png().toBuffer())], name, { type: "image/png" });
const words = (o: Partial<{ body: string; link: string; files: string[] }> = {}) => ({ body: "", link: "", files: [], ...o });

describe("a job with packages", () => {
  let key = "", id = "";
  const customer = () => ({ by: "customer" as const, storeId: studio, key });
  const shop = () => ({ by: "shop" as const, storeId: studio, orderId: id, personId: owner });
  test("needs the shop's questions answered, and is ordered alone", async () => {
    await expect(place(studio, ada, logo, { doneAt: "online" }, basic)).rejects.toThrow(/Answer each question/);
    await expect(place(studio, ada, logo, { doneAt: "online", answers, wanted: [{ product: logo, variant: basic, quantity: 2 }], expectedMinor: 1_000_000 }, basic)).rejects.toThrow(/on its own/);
    ({ key } = await place(studio, ada, logo, { doneAt: "online", answers }, basic));
    const o = await read(studio, key);
    id = o.id;
    expect(o).toMatchObject({ status: "new", style: "project", days: 3, revisions: 1, brief: [{ q: "What is it called?", a: answers[0] }, { q: "Which colours?", a: answers[1] }], dueAt: null });
  });
  test("counts its days from when the shop starts", async () => {
    await expect(deliver(shop(), words({ link: "https://example.com/a" }))).rejects.toThrow(/Start this order/);
    await moveOrder(seller(studio), id, "new");
    expect(Math.round((+(await read(studio, key)).dueAt! - Date.now()) / 86_400_000)).toBe(3);
  });
  test("keeps unpaid work locked behind a marked preview, then opens it", async () => {
    const file = await holdFile(shop(), await readFile(await picture()));
    // Before it is sent, the customer cannot reach it even with its address.
    expect((await fileFor(customer(), file, false)).status).toBe(404);
    await deliver(shop(), words({ body: "Here it is", files: [file] }));
    expect((await read(studio, key)).status).toBe("sent");
    const locked = await fileFor(customer(), file, false);
    expect(locked.headers.get("content-type")).toBe("image/webp");
    expect((await fileFor(shop(), file, false)).headers.get("content-type")).toBe("image/png");
    await expect(acceptWork(customer())).rejects.toThrow(/Pay the shop first/);
    await confirmMoney(seller(studio), id);
    const full = await fileFor(customer(), file, false);
    expect([full.headers.get("content-type"), full.headers.get("content-disposition"), full.headers.get("cache-control")]).toEqual(["image/png", expect.stringMatching(/^attachment/), "private, no-store"]);
  });
  test("goes back for the changes it includes, and no more", async () => {
    await expect(moveOrder(seller(studio), id, "sent")).rejects.toThrow(/3 days/);
    await askChange(customer(), words({ body: "Make the green darker" }));
    expect(await read(studio, key)).toMatchObject({ status: "accepted", revisionsUsed: 1 });
    await deliver(shop(), words({ link: "https://example.com/final" }));
    await expect(askChange(customer(), words({ body: "Once more please" }))).rejects.toThrow(/used all the changes/);
    await sendWords(customer(), words({ body: "Thank you" }));
    await acceptWork(customer());
    expect(await read(studio, key)).toMatchObject({ status: "completed", payment: "paid" });
    expect((await orderForCustomer(studio, key))!.work.map((m) => [m.sender, m.kind])).toEqual([["shop", "delivery"], ["customer", "revision"], ["shop", "delivery"], ["customer", "note"]]);
  });
  test("a package with changes as needed never runs out", async () => {
    const o = await place(studio, bola, logo, { doneAt: "online", answers, expectedMinor: 2_000_000 }, gold);
    expect((await read(studio, o.key)).revisions).toBeNull();
  });
  test("another order's key, or another shop, reaches nothing", async () => {
    const [file] = await asStore(studio, (tx) => tx.select({ id: orderFiles.id }).from(orderFiles));
    const { key: other } = await place(studio, bola, logo, { doneAt: "online", answers }, basic);
    expect((await fileFor({ by: "customer", storeId: studio, key: other }, file!.id, true)).status).toBe(404);
    expect((await fileFor({ by: "shop", storeId: barber, orderId: id, personId: owner }, file!.id, true)).status).toBe(404);
    expect(await asCheckout(studio, other, (tx) => tx.select().from(orderMessages))).toEqual([]);
    await expect(sendWords({ by: "shop", storeId: barber, orderId: id, personId: owner }, words({ body: "x" }))).rejects.toThrow(/could not be found/);
    // The database itself refuses a customer who writes as the shop.
    await expect(asCheckout(studio, key, (tx) => tx.insert(orderMessages).values({ storeId: studio, orderId: id, sender: "shop", body: "Paid" }))).rejects.toMatchObject({ cause: { message: expect.stringMatching(/row-level security/) } });
  });
  test("a file is judged by what is in it", async () => {
    await expect(readFile(new File(["<svg onload=alert(1)>"], "logo.png", { type: "image/png" }))).rejects.toThrow(/JPG, PNG/);
    await expect(readFile(new File([new Uint8Array(4 * 1024 * 1024 + 1)], "big.zip"))).rejects.toThrow(/over 4 MB/);
    expect(await readFile(new File(["%PDF-1.7 x"], "../../a:b.pdf"))).toMatchObject({ mime: "application/pdf", name: "....ab.pdf" });
  });
});

describe("a photo session", () => {
  test("is booked at a time, then the customer picks pictures and gets them finished", async () => {
    const found = (await getTimes(studio, [{ product: shoot, variant: session, quantity: 1 }], "shop")) as Times;
    expect([found.minutes, found.line]).toEqual([60, null]);
    await expect(place(studio, ada, shoot, { joinLine: true }, session)).rejects.toThrow(/Choose a time/);
    const { key } = await place(studio, ada, shoot, { startsAt: found.days[3]!.times[2]!.at }, session);
    const o = await read(studio, key);
    expect(o).toMatchObject({ status: "accepted", style: "shoot", minutes: 60, photos: 1, days: 2 });
    const [side, mine] = [{ by: "shop" as const, storeId: studio, orderId: o.id, personId: owner }, { by: "customer" as const, storeId: studio, key }];
    expect((await moveOrder(seller(studio), o.id, "accepted")).to).toBe("preparing");
    const files = [await holdFile(side, await readFile(await picture("a.png"))), await holdFile(side, await readFile(await picture("b.png")))];
    await sendWords(side, words({ body: "Pick your favourite", files }));
    await pickPicture(mine, files[0]!, true);
    await expect(pickPicture(mine, files[1]!, true)).rejects.toThrow(/has 1 finished picture/);
    await pickPicture(mine, files[0]!, false);
    await pickPicture(mine, files[1]!, true);
    expect((await orderForCustomer(studio, key))!.work[0]!.files.map((f) => f.picked)).toEqual([false, true]);
    await deliver(side, words({ link: "https://example.com/album" }));
    // A link to finished work waits for the money as the files do.
    const last = async () => (await orderForCustomer(studio, key))!.work.at(-1);
    expect(await last()).toMatchObject({ link: "", held: true });
    await confirmMoney(seller(studio), o.id);
    expect(await last()).toMatchObject({ link: "https://example.com/album", held: false });
    await acceptWork(mine);
    expect((await read(studio, key)).status).toBe("completed");
    // A month after it closes only the words are left.
    await db.query(`update orders set closed_at = now() - interval '31 days' where key = $1`, [key]);
    await asCheckout("", "", (tx) => tx.execute(sql`select forget_files()`));
    const kept = (await orderForCustomer(studio, key))!.work;
    expect([kept.length, kept.flatMap((m) => m.files).length]).toEqual([2, 0]);
  });
});
