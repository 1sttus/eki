"use client";
/** What makes èki behave like an app on a phone. Wide screens never show any of it. */
import { useEffect, useRef, useState, type ReactNode, type TouchEvent } from "react";

const line = { viewBox: "0 0 24 24", "aria-hidden": true, fill: "none", stroke: "currentColor", strokeWidth: 1.8, strokeLinecap: "round", strokeLinejoin: "round" } as const;

/** Goes to the page before, or to `href` when someone arrived here from elsewhere. It is a real link, so it works before the page has loaded. */
export function Back({ href, className = "" }: { href: string; className?: string }) {
  return (
    <a href={href} aria-label="Back" onClick={(e) => {
      const from = document.referrer && URL.canParse(document.referrer) ? new URL(document.referrer).origin : null;
      if (from !== location.origin || history.length < 2) return;
      e.preventDefault();
      history.back();
    }} className={`grid h-11 w-11 shrink-0 place-items-center ${className}`}><svg {...line} className="h-6 w-6"><path d="M19 12H5m6-7-7 7 7 7" /></svg></a>
  );
}

/** Calls `step` when a finger moves sideways. */
export function useSwipe(step: (by: number) => void) {
  const from = useRef<{ x: number; y: number } | null>(null);
  return {
    onTouchStart: (e: TouchEvent) => { const t = e.touches[0]!; from.current = e.touches.length === 1 ? { x: t.clientX, y: t.clientY } : null; },
    onTouchEnd: (e: TouchEvent) => {
      if (!from.current) return;
      const t = e.changedTouches[0]!, x = t.clientX - from.current.x, y = t.clientY - from.current.y;
      from.current = null;
      if (Math.abs(x) > 40 && Math.abs(x) > Math.abs(y) * 1.5) step(x < 0 ? 1 : -1);
    },
  };
}

/** Which slide is showing. Each dot goes to its own slide. */
export function Dots({ names, at, go, className = "" }: { names: string[]; at: number; go: (i: number) => void; className?: string }) {
  return (
    <div className={`flex md:hidden ${className}`}>
      {names.map((name, i) => <button key={i} type="button" onClick={() => go(i)} aria-label={`Show ${name}`} aria-current={i === at} className="group grid h-8 min-w-6 place-items-center"><span className="block h-2 w-2 rounded-full bg-black/30 transition-[width] group-aria-current:w-5 group-aria-current:bg-black motion-reduce:transition-none" /></button>)}
    </div>
  );
}

/** A panel that slides up from the bottom. The browser opens it, so it works before the page has loaded. A link inside closes it. */
export function Sheet({ id, title, children }: { id: string; title: string; children: ReactNode }) {
  const box = useRef<HTMLDivElement>(null);
  return (
    <div ref={box} id={id} popover="auto" className="sheet bg-white p-0 text-ink lg:hidden" onClick={(e) => (e.target as Element).closest("a") && box.current?.hidePopover()}>
      <div className="sticky top-0 z-10 flex items-center justify-between border-b border-line bg-white py-1.5 pl-4 pr-1.5"><h2 className="text-xl">{title}</h2><button type="button" popoverTarget={id} popoverTargetAction="hide" className="min-h-11 px-3 font-medium text-market-deep">Close</button></div>
      <div className="p-4 pb-[calc(1.5rem+env(safe-area-inset-bottom))]">{children}</div>
    </div>
  );
}

/** A thin line across the top from the tap until the next page arrives. An installed app has no browser bar to show it. */
export function Leaving() {
  useEffect(() => {
    const root = document.documentElement;
    let timer = 0;
    const stop = () => { clearTimeout(timer); delete root.dataset.leaving; };
    const start = () => { root.dataset.leaving = ""; clearTimeout(timer); timer = window.setTimeout(stop, 12_000); };
    const click = (e: MouseEvent) => {
      const a = (e.target as Element | null)?.closest?.("a");
      if (!a?.href || e.defaultPrevented || e.button || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey || a.target || a.hasAttribute("download")) return;
      const to = new URL(a.href), home = root.dataset.home ?? location.hostname;
      if (!/^https?:$/.test(to.protocol) || (to.hostname !== home && !to.hostname.endsWith(`.${home}`))) return;
      if (to.hash && to.href.split("#")[0] === location.href.split("#")[0]) return;
      start();
    };
    const submit = (e: SubmitEvent) => { if (!e.defaultPrevented && (e.target as HTMLFormElement).method === "get") start(); };
    addEventListener("click", click);
    addEventListener("submit", submit);
    addEventListener("pageshow", stop);
    return () => { stop(); removeEventListener("click", click); removeEventListener("submit", submit); removeEventListener("pageshow", stop); };
  }, []);
  return null;
}

interface Offer extends Event { prompt: () => Promise<unknown> }
/** Offers to put èki on the home screen. Nothing shows where the browser cannot, or where it is already there. */
export function Install() {
  const [offer, setOffer] = useState<Offer | null>(null);
  const [apple, setApple] = useState(false);
  useEffect(() => {
    if (matchMedia("(display-mode: standalone)").matches || (navigator as { standalone?: boolean }).standalone) return;
    // Safari on an iPhone can do it, but only by hand.
    setApple(/iPhone|iPod/.test(navigator.userAgent) && /Safari/.test(navigator.userAgent) && !/CriOS|FxiOS|EdgiOS/.test(navigator.userAgent));
    const keep = (e: Event) => { e.preventDefault(); setOffer(e as Offer); };
    const done = () => setOffer(null);
    addEventListener("beforeinstallprompt", keep);
    addEventListener("appinstalled", done);
    return () => { removeEventListener("beforeinstallprompt", keep); removeEventListener("appinstalled", done); };
  }, []);
  if (!offer && !apple) return null;
  return (
    <div className="flex items-center gap-3.5 bg-mint p-4">
      <img src="/icons/eki-192.png" alt="" className="h-12 w-12 shrink-0" />
      <p className="min-w-0 flex-1 leading-snug"><strong className="block font-semibold">Keep èki on your phone</strong>{offer ? "Open it from your home screen." : "Tap Share, then Add to Home Screen."}</p>
      {offer && <button type="button" onClick={async () => { await offer.prompt(); setOffer(null); }} className="btn !min-h-11 shrink-0 !px-5">Add</button>}
    </div>
  );
}
