import Link from "next/link";
import type { ReactNode } from "react";
import { Logo } from "@/components/ui";
import { SignOut } from "@/modules/accounts/forms";

const steps = ["What you sell", "Your business", "Address", "Design", "Your look", "Products", "Open"];

/** During first setup a bar in the shop's colour grows with each step. Later the same pages work as settings. */
export function SetupFrame({ step, title, lead, storeId, done, color, children }: { step: number; title: string; lead: string; storeId?: string; done?: boolean; color?: string; children: ReactNode }) {
  return (
    <>
      <header className="mx-auto flex max-w-2xl items-center justify-between px-5 py-4">
        <Logo />
        {storeId ? <Link className="link" href={done ? `/stores/${storeId}` : "/"}>{done ? "Back to shop" : "Finish later"}</Link> : <SignOut />}
      </header>
      {!done && (
        <div className="mx-auto max-w-2xl px-5"><div className="h-3 overflow-hidden rounded-full bg-sheet" role="progressbar" aria-label="Setup" aria-valuemin={1} aria-valuemax={7} aria-valuenow={step} aria-valuetext={`Step ${step} of 7, ${steps[step - 1]}`}>
          <div className="h-full rounded-full bg-coral" style={{ width: `${(step / 7) * 100}%`, ...(color && { background: color }) }} />
        </div></div>
      )}
      <main className="mx-auto max-w-2xl px-5 py-8 md:py-12">
        {!done && (
          <p className="mb-3 flex justify-between text-soft">
            <span>Step {step} of 7</span>
            {storeId && step > 1 && <Link className="link" href={`/stores/${storeId}/setup/${step - 1}`}>Back</Link>}
          </p>
        )}
        <h1 className="text-4xl">{title}</h1>
        <p className="mb-8 mt-3 max-w-prose text-lg text-soft">{lead}</p>
        {children}
      </main>
    </>
  );
}
