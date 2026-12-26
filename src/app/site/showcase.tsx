"use client";
import { useState } from "react";

export interface Shown { id: string; name: string; price: string; shop: string; href: string; image: string }
const Way = ({ back }: { back?: boolean }) => <svg viewBox="0 0 24 24" aria-hidden className={`h-6 w-6 ${back ? "rotate-180" : ""}`} fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round"><path d="M4 12h16M14 6l6 6-6 6" /></svg>;

/** The tall picture on the home page. The arrows change it, and nothing moves by itself. */
export function Showcase({ goods }: { goods: Shown[] }) {
  const [at, setAt] = useState(0);
  const g = goods[at]!;
  const step = (by: number) => setAt((now) => (now + by + goods.length) % goods.length);
  const arrow = "grid h-14 w-14 place-items-center rounded-full border border-white/40 hover:border-bronze-deep hover:bg-bronze-deep";
  return (
    <div className="lg:contents">
      <a href={g.href} className="group relative block aspect-[4/5] overflow-hidden bg-bronze max-lg:order-2 lg:aspect-auto lg:min-h-[42rem]">
        {goods.map((x, i) => <img key={x.id} src={x.image} alt="" fetchPriority={i ? undefined : "high"} loading={i ? "lazy" : undefined} className={`absolute inset-0 h-full w-full object-cover mix-blend-multiply transition-opacity duration-500 motion-reduce:transition-none ${i === at ? "" : "opacity-0"}`} />)}
        <span className="absolute inset-x-0 bottom-0 bg-ink/85 px-5 py-4 text-white" aria-live="polite">
          <span className="block truncate font-display text-xl font-medium group-hover:underline group-hover:underline-offset-4">{g.name}</span>
          <span className="flex justify-between gap-4"><span className="tabular-nums">{g.price}</span><span className="truncate">{g.shop}</span></span>
        </span>
      </a>
      {goods.length > 1 && (
        <div className="flex gap-2.5 max-lg:mt-4 lg:absolute lg:bottom-14 lg:right-8">
          <button type="button" onClick={() => step(-1)} aria-label="Previous product" className={arrow}><Way back /></button>
          <button type="button" onClick={() => step(1)} aria-label="Next product" className={arrow}><Way /></button>
        </div>
      )}
    </div>
  );
}
