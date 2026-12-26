import { describe, expect, test } from "vitest";
import { asPublic, asStore } from "@/db/client";
import { products, stores } from "@/db/schema";
import { countBags, MOST, parseBags, withBag, writeBags, type Bags } from "@/lib/bags";
import { readBagged } from "@/modules/marketplace/bags";
import { createStore, setSlug } from "@/modules/stores/service";
import { sql } from "drizzle-orm";
import pg from "pg";

process.env.TWO_STEP_SECRET ??= "t".repeat(64);
const id = () => crypto.randomUUID();

describe("the cart cookie", () => {
  test("reads back exactly what was written, choices included", () => {
    const [a, b] = [id(), id()], bags: Bags = { [a]: { [id()]: 1, [`${id()}.${id()}`]: 99 }, [b]: { [id()]: 7 } };
    expect(parseBags(writeBags(bags))).toEqual(bags);
    expect(countBags(bags)).toBe(107);
    expect(writeBags(bags)).toMatch(/^[\w\-.~*|:]+$/);
  });
  test("a cookie someone wrote by hand gives nothing that was not spelled right", () => {
    const shop = id(), item = id(), good = writeBags({ [shop]: { [item]: 2 } });
    for (const bad of [undefined, "", "x", "|||", ":", `${good}0000`, good.replace("~2", "~0"), good.replace("~2", "~-1"), good.replace("~2", "~100"), "__proto__:x~1", "a".repeat(9000)]) expect(parseBags(bad), String(bad).slice(0, 40)).toEqual({});
    expect(parseBags(`rubbish|${good}|<script>`)).toEqual({ [shop]: { [item]: 2 } });
  });
  test("one shop's cart is put first, bad lines are dropped and an empty one goes", () => {
    const [a, b, item] = [id(), id(), id()];
    const both = withBag({ [a]: { [item]: 1 } }, b, { [item]: 3, nonsense: 1, [id()]: 0, [id()]: MOST + 1 });
    expect(Object.entries(both)).toEqual([[b, { [item]: 3 }], [a, { [item]: 1 }]]);
    expect(withBag(both, b, {})).toEqual({ [a]: { [item]: 1 } });
  });
  test("stays small enough for a browser to keep, and lets the oldest shop go first", () => {
    let bags: Bags = {};
    const shops = Array.from({ length: 15 }, id);
    for (const shop of shops) bags = withBag(bags, shop, Object.fromEntries(Array.from({ length: 10 }, () => [id(), 5])));
    const text = writeBags(bags);
    expect(text.length).toBeLessThanOrEqual(3400);
    const kept = Object.keys(parseBags(text));
    expect(kept[0]).toBe(shops.at(-1));
    expect(kept).not.toContain(shops[0]);
    const one = writeBags({ [shops[0]!]: Object.fromEntries(Array.from({ length: 200 }, () => [`${id()}.${id()}`, 99])) });
    expect(one.length).toBeLessThanOrEqual(3400);
    expect(countBags(parseBags(one))).toBeGreaterThan(99);
  });
});

test("the cart page shows only what a visitor may see, at the shop's own price", async () => {
  const db = new pg.Client(process.env.DATABASE_URL);
  await db.connect();
  const word = id().slice(0, 8);
  const person = (await db.query(`insert into accounts."user" (name, email) values ('Cart', $1) returning id`, [`cart-${word}@example.com`])).rows[0].id;
  await db.end();
  const shop = async (name: string, open: boolean) => {
    const store = await createStore(person, { category: "fashion", country: "NG", name });
    await asStore(store, async (tx) => { await setSlug(tx, store, person, `${name.toLowerCase()}-${word}`); if (open) await tx.update(stores).set({ publishedAt: sql`now()` }); });
    return store;
  };
  const add = async (store: string, name: string, o: Partial<typeof products.$inferInsert> = {}) => { const key = id(); await asStore(store, (tx) => tx.insert(products).values({ id: key, storeId: store, name, description: "", priceMinor: 250_000, currency: "NGN", stock: 5, ...o })); return key; };
  const open = await shop("Open", true), closed = await shop("Closed", false), other = await shop("Other", true);
  const cap = await add(open, "Cap"), secret = await add(open, "Secret", { hidden: true }), unseen = await add(closed, "Unseen"), theirs = await add(other, "Theirs");
  const shops = await readBagged({ [open]: { [cap]: 2, [secret]: 1, [theirs]: 1, [`${cap}.${id()}`]: 1, [id()]: 1 }, [closed]: { [unseen]: 1 } });
  expect(shops).toHaveLength(1);
  expect(shops[0]).toMatchObject({ id: open, name: "Open", currency: "NGN" });
  expect(shops[0]!.items).toMatchObject([{ id: cap, name: "Cap", priceMinor: 250_000, stock: 5 }]);
  expect(await readBagged({})).toEqual([]);
  expect(await asPublic((tx) => tx.select({ id: products.id }).from(products).where(sql`${products.id} = ${unseen}`))).toEqual([]);
});
