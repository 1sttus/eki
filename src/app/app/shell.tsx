import type { ReactNode } from "react";
import { Logo } from "@/components/ui";
import { SignOut } from "@/modules/accounts/forms";

export function Shell({ children }: { children: ReactNode }) {
  return (
    <>
      <header className="border-b-2 border-line">
        <div className="mx-auto flex max-w-3xl items-center justify-between px-5 py-4"><Logo /><SignOut /></div>
      </header>
      <main className="mx-auto max-w-3xl px-5 py-8 md:py-12">{children}</main>
    </>
  );
}
