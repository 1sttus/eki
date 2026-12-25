import { existsSync } from "node:fs";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import pg from "pg";
import { describe, expect, test } from "vitest";
import { captionOf, captionsFor } from "@/modules/storefront/captions";
import { isTemplate, templates, templatesFor } from "@/modules/storefront/catalogue";
import { homes } from "@/modules/storefront/homes";
import { productPath } from "@/modules/storefront/parts";
import { samplesFor } from "@/modules/storefront/samples";

const trades = ["fashion", "beauty", "food", "bakery", "groceries", "electronics", "home", "health", "crafts", "general"];
const props = (headline: string, products: ReturnType<typeof samplesFor>, coverId: string | null = null) => ({
  shop: { id: "s", name: "Test Shop", template: "x", currency: "NGN", country: { currencyDecimals: 2, locale: "en-NG", dialCode: "+234" }, products, profile: { headline, description: "What we sell.", phone: "0803 123 4567", email: "", whatsapp: "", instagram: "", delivery: "", returns: "", hours: "", announcement: "", address: "", city: "Lagos", region: "Lagos", coverId, color: "#1F6FB2" } },
  media: "/media/", base: "/shop/test",
}) as never;

describe("captions", () => {
  test.each(trades)("a %s shop opens with a caption before its owner writes one", (trade) => {
    expect(captionOf("  ", trade)).toBe(captionsFor(trade)[0]);
    expect(captionOf("My own words", trade)).toBe("My own words");
    for (const caption of captionsFor(trade)) expect(caption.length).toBeLessThanOrEqual(90);
  });
  test("a trade we do not know still gets one", () => expect(captionOf("", "boats")).toBe(captionsFor("general")[0]));
});

describe("shop designs", () => {
  test("every trade has one design made for it, shown first and suggested by the database", async () => {
    const db = new pg.Client(process.env.DATABASE_URL);
    await db.connect();
    const rows = (await db.query("select key, suggested_template from public.categories")).rows;
    await db.end();
    expect(rows.map((r) => r.key).sort()).toEqual([...trades].sort());
    for (const r of rows) {
      expect(isTemplate(r.suggested_template)).toBe(true);
      expect(templatesFor(r.key)[0]!.key, r.key).toBe(r.suggested_template);
    }
    expect(templatesFor("food")).toHaveLength(templates.length);
  });
  test.each(templates.map((t) => t.key))("%s shows the caption once and links to its products", (key) => {
    const goods = samplesFor(templates.find((t) => t.key === key)!.trade ?? "general", "NGN", 2);
    const html = renderToStaticMarkup(createElement(homes[key]!, props("Come and see", goods)));
    expect(html.match(/<h1/g)).toHaveLength(1);
    expect(html).toContain("Come and see");
    expect(goods.some((p) => html.includes(productPath(p)))).toBe(true);
    expect(html).toContain("/shop/test/");
  });
  test.each(templates.map((t) => t.key))("%s stands up with no products, one product without a photo, and hostile words", (key) => {
    const [one] = samplesFor("general", "NGN", 2);
    for (const goods of [[], [{ ...one!, imageId: null, section: "", description: "" }]]) {
      const html = renderToStaticMarkup(createElement(homes[key]!, props("<script>alert(1)</script>", goods)));
      expect(html).toContain("<h1");
      expect(html).not.toContain("<script");
    }
  });
  test("every sample photo exists", () => {
    for (const trade of trades) for (const p of samplesFor(trade, "NGN", 2)) expect(existsSync(`public${p.imageId}`), p.imageId!).toBe(true);
  });
});
