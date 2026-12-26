process.env.TWO_STEP_SECRET ??= "t".repeat(64);
import { existsSync } from "node:fs";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import pg from "pg";
import { afterAll, describe, expect, test } from "vitest";
import { captionOf, captionsFor } from "@/modules/storefront/captions";
import { inOrder, isLayout, layouts, readStyle, suits, type LayoutKey } from "@/modules/storefront/catalogue";
import { asAdmin, asPublic, asStore } from "@/db/client";
import { designs, stores } from "@/db/schema";
import { listDesigns } from "@/modules/storefront/designs";
import { eq } from "drizzle-orm";
import { createStore } from "@/modules/stores/service";
import { homes } from "@/modules/storefront/homes";
import { productPath } from "@/modules/storefront/parts";
import { samplesFor } from "@/modules/storefront/samples";

const trades = ["fashion", "beauty", "food", "bakery", "groceries", "electronics", "home", "health", "crafts", "general", "services", "other"];
const props = (headline: string, products: ReturnType<typeof samplesFor>, coverId: string | null = null) => ({
  shop: { id: "s", name: "Test Shop", layout: "market", style: {}, currency: "NGN", country: { currencyDecimals: 2, locale: "en-NG", dialCode: "+234" }, products, profile: { headline, description: "What we sell.", phone: "0803 123 4567", email: "", whatsapp: "", instagram: "", delivery: "", returns: "", hours: "", announcement: "", address: "", city: "Lagos", region: "Lagos", coverId, color: "#1F6FB2" } },
  media: "/media/", base: "/shop/test",
}) as never;

const db = new pg.Pool({ connectionString: process.env.DATABASE_URL });
afterAll(() => db.end());
const trade: Partial<Record<string, string>> = { runway: "fashion", grill: "food", oven: "bakery", harvest: "groceries", signal: "electronics", remedy: "health", locket: "crafts", glow: "beauty", lounge: "home" };

describe("captions", () => {
  test.each(trades)("a %s shop opens with a caption before its owner writes one", (trade) => {
    expect(captionOf("  ", trade)).toBe(captionsFor(trade)[0]);
    expect(captionOf("My own words", trade)).toBe("My own words");
    for (const caption of captionsFor(trade)) expect(caption.length).toBeLessThanOrEqual(90);
  });
  test("a trade we do not know still gets one", () => expect(captionOf("", "boats")).toBe(captionsFor("general")[0]));
});

describe("shop designs", () => {
  test("the vault has every layout, shops open in the Market design, and each trade is offered its own next", async () => {
    const all = await asPublic((tx) => listDesigns(tx));
    for (const key of Object.keys(layouts)) expect(all.find((d) => d.key === key), key).toMatchObject({ layout: key, style: {} });
    const rows = (await db.query("select key, suggested_template from public.categories")).rows;
    expect(rows.map((r) => r.key).sort()).toEqual([...trades].sort());
    for (const r of rows) {
      expect(r.suggested_template).toBe("market");
      const order = inOrder(all, r.key);
      expect(order[0]!.key).toBe("market");
      expect(suits(order[1]!, r.key), r.key).toBe(true);
      expect(order).toHaveLength(all.length);
    }
  });
  test("a style is read strictly, because it ends up in the page", () => {
    expect(readStyle({ page: "#fff6e9", letters: "bold", corners: "round" })).toMatchObject({ letters: "bold", corners: "round" });
    expect(readStyle({ page: "red;}</style><script>", letters: "constructor", corners: "__proto__" })).toEqual({});
    expect([null, "x", 3, []].map(readStyle)).toEqual([{}, {}, {}, {}]);
    expect(["market", "toString", "", null].map((x) => isLayout(x as string))).toEqual([true, false, false, false]);
  });
  test("only administrators change the vault, and a shop keeps a design that was taken out", async () => {
    const key = `test-${crypto.randomUUID().slice(0, 8)}`;
    const person = (await db.query(`insert into accounts."user" (name, email) values ('Vault', $1) returning id`, [`${key}@example.com`])).rows[0].id;
    const shop = await createStore(person, { category: "fashion", country: "NG", name: "Vault shop" });
    const row = { key, layout: "glow" as const, name: key, about: "For testing the vault only.", published: true, sort: 200 };
    for (const [who, work] of [
      ["a shop", () => asStore(shop, (tx) => tx.insert(designs).values(row))],
      ["a visitor", () => asPublic((tx) => tx.insert(designs).values(row))],
      ["a shop changing one", () => asStore(shop, (tx) => tx.update(designs).set({ name: "Mine" }).where(eq(designs.key, "glow")))],
      ["an administrator removing one", () => asAdmin((tx) => tx.delete(designs).where(eq(designs.key, "glow")))],
    ] as const) expect(String((await work().then(() => null, (e: Error) => e.cause ?? e))), who).toMatch(/permission denied/);
    await asAdmin((tx) => tx.insert(designs).values(row));
    await asStore(shop, (tx) => tx.update(stores).set({ template: key }));
    await asAdmin((tx) => tx.update(designs).set({ published: false }).where(eq(designs.key, key)));
    const seen = async (current?: string) => (await asStore(shop, (tx) => listDesigns(tx, current))).some((d) => d.key === key);
    expect([await seen(key), await seen("market")]).toEqual([true, false]);
    const refused = (work: Promise<unknown>) => work.then(() => "", (e: Error) => String((e.cause as Error)?.message ?? e.message));
    expect(await refused(asStore(shop, (tx) => tx.update(stores).set({ template: "no-such-design" })))).toMatch(/foreign key/);
    expect(await refused(asAdmin((tx) => tx.update(designs).set({ published: false }).where(eq(designs.key, "market"))))).toMatch(/starting_design_stays/);
  });
  test.each(Object.keys(layouts) as LayoutKey[])("%s shows the caption once and links to its products", (key) => {
    const goods = samplesFor(trade[key] ?? "general", "NGN", 2);
    const html = renderToStaticMarkup(createElement(homes[key], props("Come and see", goods)));
    expect(html.match(/<h1/g)).toHaveLength(1);
    expect(html).toContain("Come and see");
    expect(goods.some((p) => html.includes(productPath(p)))).toBe(true);
    expect(html).toContain("/shop/test/");
  });
  test.each(Object.keys(layouts) as LayoutKey[])("%s stands up with no products, one product without a photo, and hostile words", (key) => {
    const [one] = samplesFor("general", "NGN", 2);
    for (const goods of [[], [{ ...one!, imageId: null, section: "", description: "" }]]) {
      const html = renderToStaticMarkup(createElement(homes[key], props("<script>alert(1)</script>", goods)));
      expect(html).toContain("<h1");
      expect(html).not.toContain("<script");
    }
  });
  test("every sample photo exists", () => {
    for (const trade of trades) for (const p of samplesFor(trade, "NGN", 2)) expect(existsSync(`public${p.imageId}`), p.imageId!).toBe(true);
  });
});
