"use client";
import { useState, type ReactNode } from "react";

const Way = ({ back }: { back?: boolean }) => <svg viewBox="0 0 24 24" aria-hidden className={`h-5 w-5 ${back ? "rotate-180" : ""}`} fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round"><path d="m9 5 7 7-7 7" /></svg>;

/** The big picture on a Market shop. The arrows change it, and nothing moves by itself. Every slide is in the page, so the shop's caption can always be found. */
export function Stage({ slides, names }: { slides: ReactNode[]; names: string[] }) {
  const [at, setAt] = useState(0);
  const arrow = "grid h-11 w-11 place-items-center bg-white text-black hover:bg-black hover:text-white";
  const step = (by: number) => setAt((now) => (now + by + slides.length) % slides.length);
  return (
    <div role="group" aria-roledescription="carousel" aria-label="Highlights" className="relative grid min-h-80 overflow-hidden bg-(--shop-tint) text-black md:min-h-[28rem]">
      {slides.map((slide, i) => <div key={names[i]} role="group" aria-roledescription="slide" aria-label={names[i]} hidden={i !== at} className="stage-slide grid min-w-0 [&[hidden]]:hidden">{slide}</div>)}
      {slides.length > 1 && (
        <div className="absolute bottom-4 left-4 z-10 flex items-center gap-1.5 md:bottom-6 md:left-9">
          <button type="button" onClick={() => step(-1)} aria-label="Previous" className={arrow}><Way back /></button>
          <button type="button" onClick={() => step(1)} aria-label="Next" className={arrow}><Way /></button>
          <span className="bg-white/85 px-2.5 py-1 text-[15px] tabular-nums" aria-live="polite">{at + 1} of {slides.length}</span>
        </div>
      )}
    </div>
  );
}
