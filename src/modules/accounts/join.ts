import { bagPattern } from "@/modules/orders/bag-link";

const buying = new RegExp(`^/buy/[a-z0-9-]{3,40}\\?bag=${bagPattern}$`);

/**
 * Where to go after signing in. Only these pages, spelled exactly, so a link can never send someone elsewhere:
 * an invitation, starting a shop, their orders, delivering, or a checkout with its bag.
 */
export function afterSignIn({ join, next }: { join?: unknown; next?: unknown }): string | null {
  if (typeof join === "string" && /^[\w-]{32}$/.test(join)) return `/join/${join}`;
  if (typeof next === "string" && (next === "/new" || next === "/account" || next === "/deliver" || buying.test(next))) return next;
  return null;
}
/** Carries the same place from the sign-in page to the sign-up page and back. */
export const carry = (path: string | null) => (!path ? "" : path.startsWith("/join/") ? `?join=${path.slice(6)}` : `?${new URLSearchParams({ next: path })}`);
