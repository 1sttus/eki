"use client";
import { useMemo } from "react";
import { countBags, MOST, parseBags } from "@/lib/bags";
import { readBags, saveBag, useBagText, useReady } from "@/lib/use-bags";

const line = { viewBox: "0 0 24 24", "aria-hidden": true, fill: "none", stroke: "currentColor", strokeWidth: 1.8, strokeLinecap: "round", strokeLinejoin: "round" } as const;

/** The cart in the bar at the top, with how many things are waiting in every shop's bag together. */
export function CartLink({ initial, className, href = "/cart", current, word = "max-lg:sr-only", icon = "h-7 w-7" }: { initial: string; className: string; href?: string; current?: boolean; word?: string; icon?: string }) {
  const text = useBagText(initial);
  const n = useMemo(() => countBags(parseBags(text)), [text]);
  return (
    <a href={href} aria-current={current ? "page" : undefined} aria-label={`Cart, ${n} ${n === 1 ? "item" : "items"}`} className={className}>
      <span className="relative">
        <svg {...line} className={icon}><path d="M3 4h2.3l2.2 11h10.6L20.5 7.5H6M9 20a1.2 1.2 0 1 0 0-2.4A1.2 1.2 0 0 0 9 20ZM17 20a1.2 1.2 0 1 0 0-2.4 1.2 1.2 0 0 0 0 2.4Z" /></svg>
        {n > 0 && <span key={n} className="cart-count absolute -right-2.5 -top-2 grid h-5.5 min-w-5.5 place-items-center rounded-full bg-sun px-1 text-[13px] font-bold leading-none tabular-nums text-ink">{n > 99 ? "99+" : n}</span>}
      </span>
      <span className={word}>Cart</span>
    </a>
  );
}

/** Puts a product in its shop's bag without leaving the page. Once it is there, the button says how many. */
export function QuickAdd({ store, product, name, stock }: { store: string; product: string; name: string; stock: number | null }) {
  const text = useBagText();
  const n = useMemo(() => parseBags(text)[store]?.[product] ?? 0, [text, store, product]);
  const ready = useReady();
  const full = n >= Math.min(stock ?? MOST, MOST);
  return (
    <button type="button" disabled={full || !ready} onClick={() => { const bag = readBags()[store] ?? {}; saveBag(store, { ...bag, [product]: (bag[product] ?? 0) + 1 }); }}
      aria-label={n ? `Add another ${name} to cart, ${n} in it now` : `Add ${name} to cart`} title={full ? "That is all the shop has" : undefined}
      className={`relative z-10 -mb-0.5 -mr-0.5 grid h-11 w-11 shrink-0 place-items-center font-semibold tabular-nums ${n ? "bg-market-deep text-white" : "bg-mint text-market-deep hover:bg-market-deep hover:text-white"}`}>
      {n ? <span key={n} className="cart-count">{n}</span> : <svg {...line} strokeWidth={2.2} className="h-5 w-5"><path d="M12 5v14M5 12h14" /></svg>}
    </button>
  );
}
