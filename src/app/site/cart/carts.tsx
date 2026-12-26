"use client";
import { useEffect, useMemo } from "react";
import { Tile } from "@/components/ui";
import { MOST, parseBags, type Bag } from "@/lib/bags";
import { formatMoney } from "@/lib/money";
import { readBags, saveBag, useBagText, useReady } from "@/lib/use-bags";
import type { BaggedShop } from "@/modules/marketplace/bags";
import { writeBag } from "@/modules/orders/bag-link";

const least = (n: number, stock: number | null) => Math.min(n, stock ?? MOST, MOST);

/** One cart for each shop, because each shop takes its own payment and sends its own goods. */
export function CartsView({ shops, initial, empty }: { shops: BaggedShop[]; initial: string; empty: React.ReactNode }) {
  const text = useBagText(initial);
  const ready = useReady();
  const bags = useMemo(() => parseBags(text), [text]);
  useEffect(() => {
    // Anything sold out or taken away since is dropped, so the number in the bar matches what is here.
    const now = readBags(), seen = parseBags(initial);
    for (const [store, bag] of Object.entries(now)) {
      const items = shops.find((s) => s.id === store)?.items ?? [];
      const next: Bag = {};
      for (const [id, n] of Object.entries(bag)) {
        const item = items.find((i) => i.id === id);
        if (item ? least(n, item.stock) > 0 : !seen[store]?.[id]) next[id] = item ? least(n, item.stock) : n;
      }
      if (JSON.stringify(next) !== JSON.stringify(bag)) saveBag(store, next);
    }
  }, [shops, initial]);
  const change = (store: string, id: string, n: number) => { const { [id]: _, ...rest } = readBags()[store] ?? {}; saveBag(store, n > 0 ? { ...(readBags()[store] ?? {}), [id]: n } : rest); };
  const filled = shops.flatMap((s) => {
    const lines = s.items.flatMap((item) => { const n = least(bags[s.id]?.[item.id] ?? 0, item.stock); return n > 0 ? [{ item, n }] : []; });
    return lines.length ? [{ ...s, lines }] : [];
  });
  if (!filled.length) return empty;
  const step = "grid h-11 w-11 place-items-center text-lg hover:bg-mint disabled:opacity-35";
  return (
    <>
      {filled.length > 1 && <p className="mt-2 text-lg text-soft">You are buying from {filled.length} shops. Each one takes its own order.</p>}
      <ul className="mt-6 space-y-4">
        {filled.map((s) => {
          const money = (minor: number) => formatMoney(minor, s.currency, s.decimals, s.locale);
          const total = s.lines.reduce((sum, l) => sum + l.item.priceMinor * l.n, 0);
          return (
            <li key={s.id} className="bg-white lg:grid lg:grid-cols-[minmax(0,1fr)_20rem]">
              <div className="p-4 md:p-6">
                <h2 className="flex items-center gap-3 text-2xl"><a href={s.href} className="min-w-0 truncate hover:text-market-deep hover:underline hover:underline-offset-4">{s.name}</a>{s.demo && <span className="bg-sun px-2 py-1 text-sm font-medium leading-none tracking-normal">Demo</span>}</h2>
                <ul className="mt-2 divide-y divide-line">
                  {s.lines.map(({ item, n }) => (
                    <li key={item.id} className="flex gap-4 py-4">
                      {item.image ? <img src={item.image} alt="" className="h-24 w-24 shrink-0 object-cover" /> : <Tile name={item.name} className="h-24 w-24 shrink-0" />}
                      <div className="min-w-0 flex-1">
                        <div className="gap-6 sm:flex sm:justify-between">
                          <p className="min-w-0"><a href={item.href} className="break-words font-medium leading-snug hover:underline hover:underline-offset-4">{item.name}</a>{item.choices && <span className="block text-[15px] text-soft">{item.choices}</span>}</p>
                          <p className="shrink-0 text-lg font-semibold tabular-nums">{money(item.priceMinor * n)}</p>
                        </div>
                        <div className="mt-2 flex items-center gap-5">
                          <div className="flex items-center border border-line">
                            <button type="button" className={step} disabled={!ready} onClick={() => change(s.id, item.id, n - 1)} aria-label={`One fewer ${item.name}`}>−</button>
                            <span className="min-w-7 text-center tabular-nums" aria-live="polite">{n}</span>
                            <button type="button" className={step} disabled={!ready || n >= least(MOST, item.stock)} onClick={() => change(s.id, item.id, n + 1)} aria-label={`One more ${item.name}`}>+</button>
                          </div>
                          <button type="button" disabled={!ready} onClick={() => change(s.id, item.id, 0)} aria-label={`Remove ${item.name}`} className="min-h-11 text-soft underline underline-offset-4 hover:text-ink">Remove</button>
                        </div>
                      </div>
                    </li>
                  ))}
                </ul>
              </div>
              <div className="border-line p-4 max-lg:border-t md:p-6 lg:border-l">
                <p className="flex items-baseline justify-between font-display text-xl font-bold tabular-nums"><span>Total</span><span>{money(total)}</span></p>
                <p className="mt-1 text-[15px] leading-snug text-soft">{s.checkout ? "You see the delivery cost before you pay." : `${s.name} takes orders by message. Send your cart from the shop.`}</p>
                <a href={s.checkout ? `${s.checkout}?bag=${writeBag(s.lines.map((l) => [l.item.id, l.n]))}` : `${s.href}#cart`} className="btn mt-4 w-full">{s.checkout ? "Check out" : "Send this order"}</a>
                <a href={s.href} className="btn-quiet mt-2.5 w-full">Keep shopping here</a>
              </div>
            </li>
          );
        })}
      </ul>
    </>
  );
}
