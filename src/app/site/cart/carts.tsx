"use client";
import { useEffect, useMemo } from "react";
import { Tile } from "@/components/ui";
import { MOST, parseBags, type Bag } from "@/lib/bags";
import { formatMoney } from "@/lib/money";
import { readBags, saveBag, useBagText, useReady } from "@/lib/use-bags";
import type { BaggedShop } from "@/modules/marketplace/bags";
import { orderText } from "@/modules/storefront/bag";
import { writeBag } from "@/modules/orders/bag-link";

const least = (n: number, stock: number | null) => Math.min(n, stock ?? MOST, MOST);

const note = (s: BaggedShop) => (s.checkout ? `You see the full cost before you pay${s.chat ? ", or send it straight to the shop" : ""}.` : `${s.name} takes orders by message.`);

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
  // With one shop there is one total, so on a phone it stays in reach above the tabs.
  const bar = filled.length === 1;
  const step = "grid h-11 w-11 place-items-center text-lg hover:bg-mint disabled:opacity-35";
  return (
    <>
      {filled.length > 1 && <p className="pt-3 text-soft md:mt-2 md:pt-0 md:text-lg">You are buying from {filled.length} shops. Each one takes its own order.</p>}
      <ul className={`mt-3 space-y-3 md:mt-6 md:space-y-4 ${bar ? "max-md:pb-20" : ""}`}>
        {filled.map((s) => {
          const money = (minor: number) => formatMoney(minor, s.currency, s.decimals, s.locale);
          const total = s.lines.reduce((sum, l) => sum + l.item.priceMinor * l.n, 0);
          const book = s.lines.every((l) => l.item.serviceAt) ? "Book" : "Order";
          const send = s.chat && `${s.chat}?text=${encodeURIComponent(orderText(s, s.lines.map((l) => ({ item: { ...l.item, currency: s.currency }, quantity: l.n })), ""))}`;
          const chat = (look: string) => send && s.checkout && <a href={send} rel="noreferrer" className={`btn-quiet w-full ${look}`}>{book} on WhatsApp</a>;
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
              {bar && <div className="px-4 pb-4 md:hidden"><p className="mb-3 text-[15px] leading-snug text-soft">{note(s)} <a href={s.href} className="link">Keep shopping here</a></p>{chat("")}</div>}
              <div className={`border-line p-4 max-lg:border-t md:p-6 lg:border-l ${bar ? "above-tabs max-md:flex max-md:items-center max-md:gap-5 max-md:bg-white max-md:py-2.5" : ""}`}>
                <p className={`flex font-display text-xl font-bold tabular-nums ${bar ? "max-md:flex-col max-md:leading-tight md:items-baseline md:justify-between" : "items-baseline justify-between"}`}><span className={bar ? "max-md:text-[15px] max-md:font-medium" : ""}>Total</span><span>{money(total)}</span></p>
                <p className={`mt-1 text-[15px] leading-snug text-soft ${bar ? "max-md:hidden" : ""}`}>{note(s)}</p>
                <a href={s.checkout ? `${s.checkout}?bag=${writeBag(s.lines.map((l) => [l.item.id, l.n]))}` : (send ?? `${s.href}#cart`)} className={`btn w-full ${bar ? "max-md:flex-1 md:mt-4" : "mt-4"}`}>{s.checkout ? "Check out" : send ? `${book} on WhatsApp` : "Send this order"}</a>
                {chat(`mt-2.5 ${bar ? "max-md:!hidden" : ""}`)}
                <a href={s.href} className={`btn-quiet mt-2.5 w-full ${bar ? "max-md:!hidden" : ""}`}>Keep shopping here</a>
              </div>
            </li>
          );
        })}
      </ul>
    </>
  );
}
