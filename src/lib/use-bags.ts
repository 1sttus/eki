"use client";
import { useSyncExternalStore } from "react";
import { BAGS, isId, parseBags, withBag, writeBags, type Bag } from "./bags";

const CHANGED = "eki-bags";
/** Kept here too, for a browser that refuses cookies. The bag then lasts until the page closes. */
let memory: string | null = null;
const saved = () => new RegExp(`(?:^|; )${BAGS}=([^;]*)`).exec(document.cookie)?.[1] ?? null;
const readText = () => saved() ?? memory ?? "";
export const readBags = () => parseBags(readText());

export function saveBag(shop: string, bag: Bag) {
  if (!isId(shop)) return;
  const text = writeBags(withBag(readBags(), shop, bag));
  const home = document.documentElement.dataset.home ?? location.hostname;
  const write = (domain: string) => { document.cookie = `${BAGS}=${text};${domain} path=/; max-age=${text ? 60 * 86400 : 0}; samesite=lax${location.protocol === "https:" ? "; secure" : ""}`; };
  write(` domain=${home};`);
  // A browser may refuse to share it between addresses. It is then kept for this address alone.
  if ((saved() ?? "") !== text) write("");
  memory = saved() === null && text ? text : null;
  dispatchEvent(new Event(CHANGED));
}

const watch = (tell: () => void) => {
  // Other tabs and a page brought back with the Back button may show an old count until they are looked at again.
  const on = [CHANGED, "focus", "pageshow"];
  on.forEach((e) => addEventListener(e, tell));
  return () => on.forEach((e) => removeEventListener(e, tell));
};
/** The cookie's text, kept up to date. `initial` is what the server saw, so the first paint is already right. */
export const useBagText = (initial = "") => useSyncExternalStore(watch, readText, () => initial);
/** False until the page can answer a tap, so a button never swallows one. */
export const useReady = () => useSyncExternalStore(() => () => {}, () => true, () => false);
