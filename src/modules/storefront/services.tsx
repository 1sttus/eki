"use client";
import { useEffect, useState } from "react";
import { isId } from "@/lib/bags";
import { lasts } from "@/modules/orders/diary";
import { getLine } from "@/modules/orders/buy-actions";
import { writeBag } from "@/modules/orders/bag-link";
import { aheadText, changesText, daysText, picturesText } from "@/modules/orders/ways";
import { useBag } from "./bag";

type Line = NonNullable<Awaited<ReturnType<typeof getLine>>>;
const REFRESH = 60_000;

/** How busy the shop is right now. It looks again every minute while someone is reading. */
export function LiveLine({ storeId, minutes, className = "" }: { storeId: string; minutes: number; className?: string }) {
  const [line, setLine] = useState<Line | null>(null);
  useEffect(() => {
    if (!isId(storeId)) return;
    let gone = false;
    const look = () => { if (document.visibilityState === "visible") getLine(storeId, minutes).then((next) => !gone && setLine(next), () => { /* The last answer stays until the connection is back. */ }); };
    look();
    const timer = setInterval(look, REFRESH);
    document.addEventListener("visibilitychange", look);
    return () => { gone = true; clearInterval(timer); document.removeEventListener("visibilitychange", look); };
  }, [storeId, minutes]);
  if (!line) return null;
  return (
    <p role="status" className={`flex items-start gap-3 rounded-[min(var(--card-r),1rem)] bg-(--shop-tint) px-4 py-3 ${className}`}>
      <span aria-hidden className={`mt-2 h-2.5 w-2.5 shrink-0 rounded-full ${line.open ? "bg-(--shop-strong)" : "bg-(--muted)"}`} />
      <span>{line.open ? <><strong className="font-semibold">{line.ahead ? `Waiting time now: ${line.about}` : "No waiting right now"}</strong><span className="block text-[15px]">{line.ahead ? `${aheadText(line.ahead)}. ` : ""}Join the line, or pick a time that suits you.</span></> : <><strong className="font-semibold">{line.why}</strong><span className="block text-[15px]">You can still pick a time.</span></>}</span>
    </p>
  );
}

export interface Pack { id: string; name: string; price: string; minutes: number | null; days: number | null; revisions: number | null; photos: number | null; includes: string[] }
export const Check = ({ className = "mt-1 h-4 w-4" }: { className?: string }) => <svg viewBox="0 0 20 20" aria-hidden className={`${className} shrink-0 text-(--shop-strong)`} fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round"><path d="m4 10.500 4 4 8-9" /></svg>;

/** Choosing a package. It goes straight to its own checkout, because each one has its own details to fill in. */
export function PackagePicker({ product, packs, checkout, shoot }: { product: string; packs: Pack[]; checkout: string | null; shoot: boolean }) {
  const { message, ready } = useBag();
  // The middle one of three is what most people compare the others with.
  const [at, setAt] = useState(packs.length === 3 ? 1 : 0);
  const pack = packs[at] ?? packs[0]!;
  const send = message(`${product}.${pack.id}`, 1);
  return (
    <div className="mt-6 overflow-hidden rounded-(--card-r) border border-(--line)">
      {packs.length > 1 && (
        <div role="radiogroup" aria-label="Package" className="grid border-b border-(--line)" style={{ gridTemplateColumns: `repeat(${packs.length}, minmax(0, 1fr))` }}>
          {packs.map((p, i) => <label key={p.id} className="relative cursor-pointer border-b-2 border-transparent bg-(--tile) px-2 py-3 text-center font-medium has-checked:border-(--shop-strong) has-checked:bg-(--page) has-checked:font-semibold has-focus-visible:outline-3 has-focus-visible:-outline-offset-3 has-focus-visible:outline-(--ink)"><input type="radio" name="package" value={p.id} checked={i === at} onChange={() => setAt(i)} className="absolute inset-0 cursor-pointer opacity-0" /><span className="block truncate">{p.name}</span></label>)}
        </div>
      )}
      <div className="p-5" aria-live="polite">
        <p className="flex items-baseline justify-between gap-4"><span className="font-display text-lg font-semibold">{pack.name}</span><span className="font-display text-2xl font-semibold tabular-nums">{pack.price}</span></p>
        <ul className="mt-3 space-y-1.5 font-medium">
          {shoot && pack.minutes && <li>{lasts(pack.minutes)} session{pack.photos ? `, ${picturesText(pack.photos)}` : ""}</li>}
          {pack.days && <li>{shoot ? `Pictures ready ${daysText(pack.days)} after the session` : `Ready in ${daysText(pack.days)}`}</li>}
          <li>{changesText(pack.revisions)}</li>
        </ul>
        {pack.includes.length > 0 && <ul className="mt-4 space-y-1.5 border-t border-(--line) pt-4">{pack.includes.map((x) => <li key={x} className="flex gap-2.5"><Check />{x}</li>)}</ul>}
        {checkout && <a href={`${checkout}?bag=${writeBag([[`${product}.${pack.id}`, 1]])}`} className="shop-btn mt-5 w-full">{shoot ? "Pick a time" : "Continue"}<span className="ml-2 tabular-nums opacity-80">{pack.price}</span></a>}
        {ready && send && <a href={send} rel="noreferrer" className={`${checkout ? "shop-btn-quiet mt-2.5" : "shop-btn mt-5"} w-full`}>Ask about this first</a>}
      </div>
    </div>
  );
}
