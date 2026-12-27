// A shop can be for anything: what someone types is filed where it belongs, or becomes a category of its own.
process.env.TWO_STEP_SECRET ??= "t".repeat(64);
import { beforeAll, describe, expect, test } from "vitest";
import { asPublic } from "@/db/client";
import { fileShop, readKnown } from "@/modules/stores/service";
import { nearTrades, sameTrade, tradesFor, type Known } from "@/modules/stores/trades";
import { ownName } from "@/modules/stores/kinds";

let known: Known;
beforeAll(async () => { known = await asPublic(readKnown); });
const file = (sells: string, trade: string, style = "") => asPublic((tx) => fileShop(tx, { sells, trade, style }));

describe("what a shop is for", () => {
  test("words èki knows go where they belong, however they are written", async () => {
    expect(await file("goods", "shoes")).toEqual({ category: "fashion", mainKind: "shoes", ownTrade: "", mainStyle: null });
    expect(await file("goods", "Cakes and bakery")).toMatchObject({ category: "bakery", mainKind: null });
    expect(await file("service", "Make up artist", "visit")).toMatchObject({ category: "services", mainKind: "make-up-artist", ownTrade: "" });
    expect(await file("service", " barber ", "visit")).toMatchObject({ mainKind: "barber", mainStyle: "visit" });
  });
  test("anything else is taken as it is", async () => {
    expect(await file("goods", "pet supplies")).toMatchObject({ category: "other", mainKind: null, ownTrade: "Pet supplies" });
    expect(await file("goods", "beekeeping gear")).toMatchObject({ category: "other", ownTrade: "Beekeeping gear" });
    expect(await file("service", "chess coaching", "visit")).toEqual({ category: "services", mainKind: null, ownTrade: "Chess coaching", mainStyle: "visit" });
    expect(await file("service", "Traduction française", "project")).toMatchObject({ ownTrade: "Traduction française", mainStyle: "project" });
  });
  test("goods and services do not take each other's places", async () => {
    expect(await file("goods", "Barbers")).toMatchObject({ category: "other", ownTrade: "Barbers" });
    expect(await file("service", "Shoes", "day")).toMatchObject({ category: "services", mainKind: null, ownTrade: "Shoes" });
  });
  test("an unfinished answer is refused", async () => {
    await expect(file("", "Shoes")).rejects.toThrow(/Choose whether/);
    await expect(file("service", "Barbers")).rejects.toThrow(/how customers get/);
    await expect(file("goods", " ")).rejects.toThrow(/Say what you sell/);
    await expect(file("service", "www.me.com", "day")).rejects.toThrow(/Say what you do/);
  });
  test("suggestions come from names first, then from words that give it away", () => {
    const services = tradesFor(known, "service"), goods = tradesFor(known, "goods");
    expect(nearTrades(services, "tra").map((t) => t.name)).toContain("Translation");
    expect(nearTrades(services, "tutor")[0]!.name).toBe("Tutoring");
    expect(nearTrades(goods, "a")).toEqual([]);
    expect(nearTrades(goods, "sneaker").map((t) => t.name)).toContain("Shoes");
    // Every suggestion is a name the market accepts, and none is there twice.
    for (const list of [services, goods]) {
      expect(list.filter((t) => !t.category).filter((t) => !ownName.safeParse(t.name).success)).toEqual([]);
      expect(new Set(list.map((t) => t.name)).size).toBe(list.length);
      expect(list.filter((t) => sameTrade(list, t.name)?.name !== t.name)).toEqual([]);
    }
  });
});
