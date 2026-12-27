import sharp from "sharp";
import { describe, expect, test } from "vitest";
import { orderText } from "@/modules/storefront/bag";
import { findProduct, off, pick, productPath, sectionsOf, type Product } from "@/modules/storefront/parts";
import { readView } from "@/modules/storefront/service";
import { compose } from "@/modules/studio/compose";
import { cutOut } from "@/modules/studio/cutout";
import { scenes } from "@/modules/studio/scenes";

const item = (n: number, name: string, more: Partial<Product> = {}): Product => ({
  id: `${n}`.repeat(8) + "-0000-4000-8000-000000000000", name, description: "", priceMinor: n * 1000, wasPriceMinor: null, currency: "NGN",
  stock: null, imageId: null, section: "", featured: false, createdAt: new Date(2026, 0, n), tags: [], options: [], variants: [], serviceAt: null, style: null, minutes: null, ...more,
});
const goods = [item(1, "Ankara gown", { section: "Dresses", description: "Cut to fit" }), item(2, "Àdìrẹ wrap", { section: "Fabric", featured: true }), item(3, "Lace gown", { section: "Dresses" })];
const names = (items: Product[]) => items.map((p) => p.name);
const all = { q: "", section: "", sort: "" };

describe("finding products", () => {
  test("search ignores accents, case and word order", () => {
    expect(names(pick([...goods], { ...all, q: "adire" }))).toEqual(["Àdìrẹ wrap"]);
    expect(names(pick([...goods], { ...all, q: "GOWN lace" }))).toEqual(["Lace gown"]);
    expect(names(pick([...goods], { ...all, q: "fit gown" }))).toEqual(["Ankara gown"]);
    expect(pick([...goods], { ...all, q: "shoe" })).toEqual([]);
  });
  test("sections and sorting", () => {
    expect(names(pick([...goods], all))[0]).toBe("Àdìrẹ wrap");
    expect(names(pick([...goods], { ...all, section: "Dresses", sort: "high" }))).toEqual(["Lace gown", "Ankara gown"]);
    expect(sectionsOf(goods)).toEqual(["Dresses", "Fabric"]);
  });
  test("a product address survives a change of name, and names without letters still work", () => {
    expect(productPath(goods[1]!)).toBe("/products/adire-wrap-22222222");
    expect(findProduct(goods, "some-old-name-22222222")).toBe(goods[1]);
    expect(productPath(item(4, "🎁"))).toBe("/products/item-44444444");
    expect(findProduct(goods, "nothing")).toBeUndefined();
  });
  test("addresses that are not pages lead nowhere", async () => {
    const photos = async () => [];
    for (const path of [["shop", "x"], ["products"], ["products", "gown-99999999"], ["cart"]]) expect(await readView(path, {}, goods, photos)).toBeNull();
    expect(await readView(["shop"], { q: ["a", "b"], sort: "x".repeat(500) }, goods, photos)).toMatchObject({ kind: "list", q: "", sort: "x".repeat(60) });
  });
  test("the saving is worked out from both prices", () => expect(off(item(3, "x", { priceMinor: 7500, wasPriceMinor: 10000 }))).toBe(25));
});

test("an order lists each line, the total and where it goes", () => {
  const line = (p: Product, quantity: number) => ({ item: { ...p, product: p.id, variant: null, choices: "", image: null }, quantity });
  const shop = { name: "Ada", decimals: 2, locale: "en-NG" };
  expect(orderText(shop, [line(item(5, "Gown"), 2), line(item(1, "Wrap"), 1)], " 4 Herbert Macaulay Way ")).toBe(
    "Hello Ada, I would like to order:\n2 x Gown (₦100)\n1 x Wrap (₦10)\nTotal: ₦110\nDeliver to: 4 Herbert Macaulay Way",
  );
  expect(orderText(shop, [line(item(1, "Wrap"), 1)], "  ")).not.toContain("Deliver");
});

describe("photo studio", () => {
  const jar = (y: number) => sharp(Buffer.from(`<svg xmlns="http://www.w3.org/2000/svg" width="800" height="1000"><rect width="800" height="1000" fill="#d8d2c4"/><rect x="260" y="${y}" width="280" height="420" rx="40" fill="#b3123c"/><rect x="290" y="${y - 70}" width="220" height="90" rx="16" fill="#1d1d2b"/></svg>`)).webp().toBuffer();
  test("cuts the product out and leaves its colour alone", { timeout: 30_000 }, async () => {
    const cut = await cutOut(await jar(330));
    expect(cut.width).toBeGreaterThan(240);
    expect(cut.width).toBeLessThan(330);
    expect(cut.height).toBeGreaterThan(420);
    expect(cut.height).toBeLessThan(540);
    const { data, info } = await sharp(cut.bytes).raw().toBuffer({ resolveWithObject: true });
    const at = (x: number, y: number) => [...data.subarray((y * info.width + x) * 4, (y * info.width + x) * 4 + 4)];
    expect(at(0, 0)[3]).toBe(0);
    expect(at(info.width >> 1, Math.round(info.height * 0.7))[3]).toBe(255);
    for (const { key } of scenes) {
      const made = await compose(cut.bytes, key, "#0B7043", 240);
      expect([made.width, made.height], key).toEqual([240, 300]);
      const middle = await sharp(made.bytes).extract({ left: 118, top: 180, width: 4, height: 4 }).resize(1, 1).raw().toBuffer();
      expect(Math.abs(middle[0]! - 0xb3), key).toBeLessThan(32);
      expect(middle[1]!, key).toBeLessThan(60);
    }
  });
  test("a product the photo cut off at the bottom stands on the bottom edge", { timeout: 30_000 }, async () => {
    const cut = await cutOut(await jar(620));
    const made = await sharp((await compose(cut.bytes, "white", "#0B7043", 240)).bytes).extract({ left: 118, top: 296, width: 4, height: 4 }).resize(1, 1).raw().toBuffer();
    expect(made[1]!).toBeLessThan(90);
  });
  test("an empty photo is explained, not guessed at", { timeout: 30_000 }, async () => {
    const wall = await sharp({ create: { width: 600, height: 600, channels: 3, background: "#cccccc" } }).webp().toBuffer();
    await expect(cutOut(wall)).rejects.toThrow(/photo/);
  });
});
