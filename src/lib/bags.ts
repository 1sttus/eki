/**
 * Every bag a visitor has filled, in one cookie that all of èki's addresses can read: the market shows how many things
 * are waiting, whichever shop's own address they were picked at. It holds ids and quantities only. Names and prices
 * always come from the shops.
 *
 * Written as  shop:item~2*item~1|shop:item~1  with ids shortened, because a cookie has little room.
 */
export type Bag = Record<string, number>;
export type Bags = Record<string, Bag>;
export const BAGS = "eki_bags";
/** Set while someone is signed in, so the market can say "Account" in place of "Sign in". It proves nothing and opens nothing. */
export const SIGNED_IN = "eki_in";
export const MOST = 99;
/** Under the 4 KB a browser allows for one cookie. The shop left alone longest goes first. */
const ROOM = 3400;
const SHOPS = 20;

export const isId = (id: string) => /^[0-9a-f]{8}(-[0-9a-f]{4}){3}-[0-9a-f]{12}$/.test(id);
const short = (id: string) => btoa(String.fromCharCode(...id.replace(/-/g, "").match(/../g)!.map((h) => parseInt(h, 16)))).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
function long(text: string) {
  const hex = [...atob(text.replace(/-/g, "+").replace(/_/g, "/"))].map((c) => c.charCodeAt(0).toString(16).padStart(2, "0")).join("");
  return [hex.slice(0, 8), hex.slice(8, 12), hex.slice(12, 16), hex.slice(16, 20), hex.slice(20)].join("-");
}
const ID = "[\\w-]{22}";
const shopShape = new RegExp(`^(${ID}):(.+)$`), itemShape = new RegExp(`^(${ID})(?:\\.(${ID}))?~([1-9]\\d?)$`);

/** Reads what a browser sent. Anything not spelled exactly right is left out. */
export function parseBags(text: string | undefined): Bags {
  const bags: Bags = {};
  for (const part of (text ?? "").slice(0, 4096).split("|").slice(0, SHOPS)) {
    const [, shop, rest] = shopShape.exec(part) ?? [];
    if (!shop) continue;
    const bag: Bag = {};
    for (const line of rest!.split("*")) {
      const [, product, variant, n] = itemShape.exec(line) ?? [];
      if (product) bag[long(product) + (variant ? `.${long(variant)}` : "")] = Number(n);
    }
    if (Object.keys(bag).length) bags[long(shop)] = bag;
  }
  return bags;
}
export function writeBags(bags: Bags): string {
  const parts = Object.entries(bags).filter(([, bag]) => Object.keys(bag).length).slice(0, SHOPS)
    .map(([shop, bag]) => `${short(shop)}:${Object.entries(bag).map(([id, n]) => `${id.split(".").map(short).join(".")}~${n}`).join("*")}`);
  while (parts.length > 1 && parts.join("|").length > ROOM) parts.pop();
  let text = parts.join("|");
  while (text.length > ROOM) text = text.slice(0, text.lastIndexOf("*"));
  return text;
}
/** Puts one shop's bag in place, first in line. */
export function withBag(bags: Bags, shop: string, bag: Bag): Bags {
  const { [shop]: _, ...others } = bags;
  const kept = Object.fromEntries(Object.entries(bag).filter(([id, n]) => id.split(".").every(isId) && Number.isInteger(n) && n > 0 && n <= MOST));
  return { ...(Object.keys(kept).length ? { [shop]: kept } : {}), ...others };
}
export const countBags = (bags: Bags) => Object.values(bags).reduce((n, bag) => n + Object.values(bag).reduce((m, q) => m + q, 0), 0);
