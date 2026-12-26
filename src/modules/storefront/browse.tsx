"use client";
import { useRef, useState } from "react";

/** Sorting applies as soon as it is chosen. Without JavaScript the button beside it does the same. */
export function Sort({ value }: { value: string }) {
  return (
    <select name="sort" aria-label="Sort by" defaultValue={value} onChange={(e) => e.target.form?.requestSubmit()} className="min-h-11 rounded-full border border-(--line) bg-(--page) px-4 font-medium">
      <option value="">Featured first</option><option value="new">Newest first</option><option value="low">Price, low to high</option><option value="high">Price, high to low</option>
    </select>
  );
}

/** Swipe on a phone. On a wide screen, one large photo with the others beneath it. */
export function Photos({ photos, name }: { photos: string[]; name: string }) {
  const [at, setAt] = useState(0);
  const strip = useRef<HTMLDivElement>(null);
  const go = (i: number) => strip.current?.scrollTo({ left: i * strip.current.clientWidth, behavior: "smooth" });
  return (
    <div>
      <div ref={strip} tabIndex={photos.length > 1 ? 0 : undefined} role="group" aria-label={`Photos of ${name}`} onScroll={(e) => setAt(Math.round(e.currentTarget.scrollLeft / e.currentTarget.clientWidth))} className="flex snap-x snap-mandatory overflow-x-auto bg-(--tile) [scrollbar-width:none] md:rounded-(--card-r)">
        {photos.map((url, i) => <img key={url} src={url} alt={i ? `${name}, photo ${i + 1}` : name} loading={i ? "lazy" : "eager"} className="aspect-square w-full shrink-0 snap-center object-cover md:aspect-[4/5]" />)}
      </div>
      {photos.length > 1 && (
        <div className="mt-3 flex gap-2.5 px-4 md:px-0">
          {photos.map((url, i) => (
            <button key={url} type="button" onClick={() => go(i)} aria-label={`Photo ${i + 1}`} aria-current={i === at} className="aspect-square w-16 overflow-hidden rounded-[min(var(--card-r),0.75rem)] outline-offset-2 aria-current:outline-2 aria-current:outline-(--ink) md:w-20">
              <img src={url} alt="" className="h-full w-full object-cover" />
            </button>
          ))}
        </div>
      )}
    </div>
  );
}
