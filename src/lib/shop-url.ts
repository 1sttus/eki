import { headers } from "next/headers";
import { env } from "./env";
import { urlFor } from "./hosts";

const local = () => /^localhost(:|$)/.test(env.baseDomain);
/** The marketplace. The live site is served from www, and the bare name forwards there. */
export const marketUrl = (path = "/") => urlFor(env.baseDomain, local() ? null : "www", path);
export const appUrl = (path = "/") => urlFor(env.baseDomain, "app", path);

/**
 * A shop's address. Every shop opens at eki.space/shop/name. Its own subdomain works too once the domain has a
 * certificate for all subdomains, and SHOP_SUBDOMAINS=yes makes that the address EKI gives out.
 */
export const shopUrl = (slug: string, path = "/") =>
  env.shopSubdomains ? urlFor(env.baseDomain, slug, path) : marketUrl(`/shop/${slug}${path === "/" ? "" : path}`);

/** The address as people write it down, around the part the seller chooses. */
export const addressParts = () => {
  const base = env.baseDomain.replace(/:\d+$/, "");
  return env.shopSubdomains ? { before: "", after: `.${base}` } : { before: `${base}/shop/`, after: "" };
};
export const shopLabel = (slug: string) => { const { before, after } = addressParts(); return before + slug + after; };

/** What goes before a link on a shop page: "/shop/name" on the main address, nothing on the shop's own. Set by proxy.ts. */
export const shopBase = async () => (await headers()).get("x-eki-base") ?? "";
