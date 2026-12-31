import Link from "next/link";
import type { ReactNode } from "react";
import { Logo } from "@/components/ui";
import { SignOut } from "@/modules/accounts/forms";
import { requireAdmin } from "@/modules/accounts/session";

export const metadata = { title: "Administration", robots: { index: false } };
export default async function Layout({ children }: { children: ReactNode }) {
  await requireAdmin();
  return (
    <>
      <header className="bg-ink text-white">
        <div className="mx-auto flex max-w-6xl flex-wrap items-center gap-x-7 gap-y-3 px-5 py-4">
          <Logo light />
          <nav className="flex flex-wrap gap-x-6 gap-y-2 font-semibold"><Link href="/shops">Shops</Link><Link href="/people">People</Link><Link href="/riders">Delivery</Link><Link href="/payments">Payments</Link><Link href="/designs">Design vault</Link><Link href="/activity">Activity</Link></nav>
          <div className="ml-auto [&_button]:text-white"><SignOut /></div>
        </div>
      </header>
      <main className="mx-auto max-w-6xl px-5 py-8">{children}</main>
    </>
  );
}
