import type { ReactNode } from "react";
import { Logo } from "@/components/ui";
import { marketUrl } from "@/lib/shop-url";
import { SignOut } from "@/modules/accounts/forms";

export function Shell({ children }: { children: ReactNode }) {
  return (
    <>
      <header className="mx-auto flex max-w-3xl items-center justify-between px-5 pb-2 pt-5"><span className="flex items-center gap-5"><Logo /><a href={marketUrl()} className="link">Go shopping</a></span><SignOut /></header>
      <main className="mx-auto max-w-3xl px-5 py-8 md:py-10">{children}</main>
    </>
  );
}
