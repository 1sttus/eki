import { headers } from "next/headers";
import { env } from "./env";
import { urlFor } from "./hosts";

const local = () => /^localhost(:|$)/.test(env.baseDomain);
/** The marketplace. The live site is served from www, and the bare name forwards there. */
export const marketUrl = (path = "/") => urlFor(env.baseDomain, local() ? null : "www", path);
export const appUrl = (path = "/") => urlFor(env.baseDomain, "app", path);

/** Whether name.eki.space opens without a security warning. See SHOP_SUBDOMAINS in env.ts. */
export const hasOwnAddress = (slug: string) => env.shopSubdomains === "all" || env.shopSubdomains.includes(slug);

/** The address EKI gives out for a shop: name.eki.space when that is safe to open, and eki.space/shop/name until then. */
export const shopUrl = (slug: string, path = "/") =>
  hasOwnAddress(slug) ? urlFor(env.baseDomain, slug, path) : marketUrl(`/shop/${slug}${path === "/" ? "" : path}`);

/** The address a new shop will have, around the part the seller chooses. */
export const addressParts = () => {
  const base = env.baseDomain.replace(/:\d+$/, "");
  return env.shopSubdomains === "all" ? { before: "", after: `.${base}` } : { before: `${base}/shop/`, after: "" };
};
export const shopLabel = (slug: string) => shopUrl(slug).replace(/^https?:\/\/(www\.)?/, "").replace(/:\d+/, "").replace(/\/$/, "");

/** What goes before a link on a shop page: "/shop/name" on the main address, nothing on the shop's own. Set by proxy.ts. */
export const shopBase = async () => (await headers()).get("x-eki-base") ?? "";
