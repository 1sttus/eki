import type { ReactNode } from "react";
import { MarketTabs } from "@/app/site/tabs";
import { Logo } from "@/components/ui";
import { marketUrl } from "@/lib/shop-url";
import { SignOut } from "@/modules/accounts/forms";

/** `tabs` shows the market's tabs on a phone, so an account is one more screen of the same app. */
export function Shell({ tabs, children }: { tabs?: boolean; children: ReactNode }) {
  return (
    <>
      <header className="mx-auto flex max-w-3xl items-center justify-between px-5 pb-2 pt-5"><span className="flex items-center gap-5"><Logo /><a href={marketUrl("/market")} className={`link ${tabs ? "max-md:hidden" : ""}`}>Go shopping</a></span><SignOut /></header>
      <main className="mx-auto max-w-3xl px-5 py-6 md:py-10">{children}</main>
      {tabs && <MarketTabs active="account" away />}
    </>
  );
}
