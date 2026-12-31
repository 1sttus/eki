import { cookies } from "next/headers";
import { Leaving } from "@/components/phone";
import { tab, TabBar, TabIcon } from "@/components/tabs";
import { BAGS, SIGNED_IN } from "@/lib/bags";
import { appUrl, marketUrl } from "@/lib/shop-url";
import { CartLink } from "./cart-link";

export type MarketTab = "home" | "categories" | "shops" | "cart" | "account";
/** The market's tabs. `away` is for pages on another address, whose links must name the market in full. */
export async function MarketTabs({ active, away, signedOut }: { active?: MarketTab; away?: boolean; signedOut?: boolean }) {
  const jar = await cookies();
  const signedIn = !signedOut && (away || jar.has(SIGNED_IN));
  const at = (path: string) => (away ? marketUrl(path) : path);
  const on = (key: MarketTab) => (active === key ? ("page" as const) : undefined);
  const look = `${tab} text-soft aria-[current]:font-semibold aria-[current]:text-market-deep`;
  return (
    <TabBar label="Main" className="border-t border-line bg-white">
      <Leaving />
      <a href={at("/market")} aria-current={on("home")} className={look}><TabIcon name="home" />Home</a>
      <a href={at("/categories")} aria-current={on("categories")} className={look}><TabIcon name="grid" />Categories</a>
      <a href={at("/shops")} aria-current={on("shops")} className={look}><TabIcon name="shop" />Shops</a>
      <CartLink href={at("/cart")} current={active === "cart"} initial={jar.get(BAGS)?.value ?? ""} className={look} word="" icon="h-6 w-6" />
      <a href={appUrl(signedIn ? "/account" : "/sign-in")} aria-current={on("account")} className={look}><TabIcon name="person" />{signedIn ? "Account" : "Sign in"}</a>
    </TabBar>
  );
}
