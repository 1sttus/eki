"use client";
import { useState } from "react";
import { Dots, useSwipe } from "@/components/phone";

export interface Shown { id: string; name: string; price: string; shop: string; href: string; image: string; demo: boolean }
const Way = ({ back }: { back?: boolean }) => <svg viewBox="0 0 24 24" aria-hidden className={`h-5 w-5 ${back ? "rotate-180" : ""}`} fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round"><path d="m9 5 7 7-7 7" /></svg>;

/** The big picture on the home page. The arrows or a finger change it, and nothing moves by itself. */
export function Showcase({ goods }: { goods: Shown[] }) {
  const [at, setAt] = useState(0);
  const g = goods[at]!;
  const step = (by: number) => setAt((now) => (now + by + goods.length) % goods.length);
  const swipe = useSwipe(step);
  const arrow = "grid h-11 w-11 place-items-center bg-white hover:bg-ink hover:text-white";
  return (
    <div {...swipe} className="relative min-h-72 touch-pan-y overflow-hidden bg-mint md:h-full md:min-h-[27rem]">
      <a href={g.href} className="group grid h-full grid-cols-2">
        <span className="z-10 flex flex-col justify-center p-5 pb-12 md:p-9 md:pb-20" aria-live="polite">
          <span className="flex items-center gap-2"><span className="truncate">{g.shop}</span>{g.demo && <span className="bg-sun px-2 py-1 text-sm font-medium leading-none">Demo</span>}</span>
          <span className="mt-1 break-words font-display text-[clamp(1.5rem,3.2vw,2.8rem)] font-bold leading-[1.08] tracking-[-0.025em]">{g.name}</span>
          <span className="mt-3 text-xl font-semibold tabular-nums md:text-2xl">{g.price}</span>
          <span className="btn-dark mt-5 w-fit max-md:hidden">See it</span>
        </span>
        <span className="relative">{goods.map((x, i) => <img key={x.id} src={x.image} alt="" fetchPriority={i ? undefined : "high"} loading={i ? "lazy" : undefined} className={`absolute inset-0 h-full w-full object-cover transition-opacity duration-500 motion-reduce:transition-none ${i === at ? "" : "opacity-0"}`} />)}</span>
      </a>
      {goods.length > 1 && (
        <Dots names={goods.map((x) => x.name)} at={at} go={setAt} className="absolute bottom-2 left-3.5 z-10" />
      )}
      {goods.length > 1 && (
        <div className="absolute bottom-5 left-9 z-10 flex gap-1.5 max-md:hidden">
          <button type="button" onClick={() => step(-1)} aria-label="Previous product" className={arrow}><Way back /></button>
          <button type="button" onClick={() => step(1)} aria-label="Next product" className={arrow}><Way /></button>
        </div>
      )}
    </div>
  );
}
