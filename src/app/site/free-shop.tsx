"use client";
import type { ReactNode } from "react";
import { useTyped } from "@/components/typed";
import { suggestSlug } from "@/modules/stores/slug";

/** The seller types a name and sees it on a stall of their own, with the address it would get. The name travels to sign-up and on into setting up the shop. */
export function ClaimAddress({ around, signUp, frame, children }: { around: { before: string; after: string }; signUp: string; frame: string; children: ReactNode }) {
  const [name, setName, box] = useTyped();
  const address = around.before + (suggestSlug(name) || "your-shop") + around.after, sign = name.trim() || "Your shop";
  return (
    <div className={`${frame} grid gap-x-16 gap-y-10 pt-12 md:pt-20 lg:grid-cols-[minmax(0,6fr)_minmax(0,5fr)]`}>
      <div className="lg:pb-24">
        {children}
        <form action={signUp} className="mt-8 max-w-xl">
          <label htmlFor="free-shop" className="mb-2 block font-medium">What is your shop called?</label>
          <div className="flex flex-col gap-2 bg-white p-1.5 focus-within:outline-3 focus-within:outline-offset-2 focus-within:outline-market-deep sm:flex-row">
            <input ref={box} id="free-shop" name="shop" value={name} onChange={(e) => setName(e.target.value)} maxLength={60} autoComplete="organization" placeholder="Mama Tega Fabrics" className="min-h-12 w-full min-w-0 flex-1 px-5 text-lg text-ink placeholder:text-soft focus:outline-none" />
            <button className="btn-dark shrink-0">Get my free shop</button>
          </div>
          <p className="mt-3.5 break-words" aria-live="polite">Your address: <strong className="font-semibold text-market-deep">{address}</strong></p>
        </form>
        <ul className="mt-10 max-w-2xl space-y-3">
          {[["A design for your trade.", "Fashion, food, cakes, gadgets and more."], ["Orders in one place.", "Stock, payments and receipts on your phone."], ["A place on this market.", "Ask for one once your shop is open. It needs a subscription."]].map(([title, text]) => <li key={title}><strong className="font-semibold">{title}</strong> {text}</li>)}
        </ul>
      </div>
      <div aria-hidden className="mx-auto flex w-full max-w-lg flex-col self-end [container-type:inline-size]">
        <span className="mx-[6%] grid h-28 place-items-center bg-ink px-5 text-white md:h-32"><span className="max-w-full truncate font-display leading-tight" style={{ fontSize: `${Math.max(6, Math.min(12, 130 / sign.length))}cqw` }}>{sign}</span></span>
        <span className="awning relative z-10 h-24 md:h-28" />
        <span className="mx-[6%] -mt-6 block bg-white px-5 pb-7 pt-12 text-center md:pt-14">
          <span className="grid grid-cols-3 gap-3">{["bake-1", "bags-3", "glow-2"].map((n) => <img key={n} src={`/demo/${n}.webp`} alt="" loading="lazy" className="aspect-square w-full object-cover" />)}</span>
          <span className="mt-5 block truncate text-lg font-semibold text-market-deep">{address}</span>
        </span>
      </div>
    </div>
  );
}
