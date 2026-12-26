import { NextRequest, type NextFetchEvent } from "next/server";
import { afterEach, describe, expect, test, vi } from "vitest";
import { contrast, dominantColor, shopColors } from "@/lib/color";
import { resolveHost, urlFor } from "@/lib/hosts";
import { formatMoney, parseMoney } from "@/lib/money";
import { shopLabel, shopUrl } from "@/lib/shop-url";
import { can } from "@/modules/stores/permissions";
import { slugProblem, suggestSlug } from "@/modules/stores/slug";
import { proxy } from "@/proxy";

describe("hosts", () => {
  test.each([
    ["eki.space", { kind: "marketplace" }],
    ["EKI.space", { kind: "marketplace" }],
    ["www.eki.space", { kind: "www" }],
    ["app.eki.space", { kind: "app" }],
    ["admin.eki.space", { kind: "admin" }],
    ["tega.eki.space", { kind: "shop", slug: "tega" }],
    ["admin.tega.eki.space", { kind: "unknown" }],
    ["evil-eki.space", { kind: "unknown" }],
    ["eki.space.evil.com", { kind: "unknown" }],
    ["eki.space:444", { kind: "unknown" }],
    ["-x-.eki.space", { kind: "unknown" }],
    ["", { kind: "unknown" }],
    [null, { kind: "unknown" }],
  ])("%s", (host, expected) => expect(resolveHost(host, "eki.space")).toEqual(expected));
  test("addresses use https except on a local machine", () => {
    expect(urlFor("eki.space", "tega")).toBe("https://tega.eki.space/");
    expect(urlFor("localhost:3000", "app", "/new")).toBe("http://app.localhost:3000/new");
  });
});

describe("a shop's own address", () => {
  afterEach(() => vi.unstubAllEnvs());
  const setUp = (ready: string) => { vi.stubEnv("BASE_DOMAIN", "eki.space"); vi.stubEnv("SHOP_SUBDOMAINS", ready); vi.stubEnv("NEXT_PUBLIC_CLERK_PUBLISHABLE_KEY", `pk_test_${btoa("clerk.example$")}`); };
  const open = async (url: string) => (await proxy(new NextRequest(url, { headers: { host: new URL(url).host } }), {} as NextFetchEvent))!.headers.get("location");

  test("is given out only when it opens without a warning", () => {
    setUp("tega, ada-bags");
    expect(shopUrl("tega", "/shop")).toBe("https://tega.eki.space/shop");
    expect(shopLabel("ada-bags")).toBe("ada-bags.eki.space");
    expect(shopUrl("new-shop")).toBe("https://www.eki.space/shop/new-shop");
    expect(shopLabel("new-shop")).toBe("eki.space/shop/new-shop");
    setUp("yes");
    expect(shopUrl("new-shop")).toBe("https://new-shop.eki.space/");
    setUp("");
    expect(shopUrl("tega")).toBe("https://www.eki.space/shop/tega");
  });
  test("takes over from the shared one, so there is one bag, and leaves pictures and other shops alone", async () => {
    setUp("tega");
    expect(await open("https://www.eki.space/shop/tega")).toBe("https://tega.eki.space/");
    expect(await open("https://eki.space/shop/tega/products/mug?colour=red")).toBe("https://tega.eki.space/products/mug?colour=red");
    expect(await open("https://www.eki.space/shop/tega/media/1?w=480")).toBeNull();
    expect(await open("https://www.eki.space/shop/tega-two")).toBeNull();
    expect(await open("https://tega.eki.space/products/mug")).toBeNull();
  });
});

describe("shop addresses", () => {
  test("suggested from the name", () => {
    expect(suggestSlug("Mama Tega's Fabrics & More")).toBe("mama-tegas-fabrics-and-more");
    expect(suggestSlug("Ọmọ Èdè")).toBe("omo-ede");
    expect(suggestSlug("JB")).toBe("jb-shop");
    expect(suggestSlug("!!!")).toBe("");
  });
  test.each(["ab", "a".repeat(41), "-abc", "abc-", "Abc", "a b c", "xn--abc", "a.b.c"])("refuses %s", (s) => expect(slugProblem(s)).toBeTruthy());
  test.each(["abc", "tega-fabrics", "a1b2", "a".repeat(40)])("accepts %s", (s) => expect(slugProblem(s)).toBeNull());
});

describe("money", () => {
  test("reads prices exactly", () => {
    expect(parseMoney("12,500.50", 2)).toBe(1250050);
    expect(parseMoney("4500", 2)).toBe(450000);
    expect(parseMoney("0.29", 2)).toBe(29);
    expect(parseMoney("1500", 0)).toBe(1500);
  });
  test.each(["", "-5", "abc", "1.999", "1e5", "5 naira"])("refuses %s", (s) => expect(parseMoney(s, 2)).toBeNull());
  test("shows the country's own currency", () => {
    expect(formatMoney(450000, "NGN", 2, "en-NG")).toBe("₦4,500");
    expect(formatMoney(1250050, "NGN", 2, "en-NG")).toBe("₦12,500.50");
  });
});

test("any chosen colour stays readable", () => {
  for (const color of ["#FFFF00", "#FFFFFF", "#000000", "#D9262E", "#7FFFD4"]) {
    const c = shopColors(color);
    expect(contrast(c.strong, "#FFFFFF")).toBeGreaterThanOrEqual(4.5);
    expect(contrast(c.onColor, color)).toBeGreaterThanOrEqual(4.5);
  }
});
test("logo colour ignores white and grey", () => {
  const pixels = [...Array(50).fill([255, 255, 255]), ...Array(20).fill([120, 120, 120]), ...Array(10).fill([200, 30, 40])].flat();
  expect(dominantColor(Uint8Array.from(pixels))).toBe("#C81E28");
  expect(dominantColor(Uint8Array.from([255, 255, 255, 0, 0, 0]))).toBeNull();
});
test("roles", () => {
  expect(can("inventory_manager", "products.edit")).toBe(true);
  expect(can("inventory_manager", "store.edit")).toBe(false);
  expect(can("order_manager", "products.edit")).toBe(false);
  expect(can("sales_manager", "store.publish")).toBe(false);
});
