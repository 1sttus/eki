"use client";
import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import { formatMoney } from "@/lib/money";

export interface BagItem { id: string; name: string; priceMinor: number; currency: string; stock: number | null; image: string | null }
interface Shop { id: string; name: string; chat: string | null; email: string | null; decimals: number; locale: string }
interface Bag { count: number; add: (id: string, quantity?: number) => void; open: () => void; ready: boolean }

const Context = createContext<Bag>({ count: 0, add: () => {}, open: () => {}, ready: false });
export const useBag = () => useContext(Context);
const MOST = 99;

export function orderText(shop: Pick<Shop, "name" | "decimals" | "locale">, lines: { item: BagItem; quantity: number }[], where: string) {
  const money = (minor: number, currency: string) => formatMoney(minor, currency, shop.decimals, shop.locale);
  const total = lines.reduce((sum, l) => sum + l.item.priceMinor * l.quantity, 0);
  return [
    `Hello ${shop.name}, I would like to order:`,
    ...lines.map((l) => `${l.quantity} x ${l.item.name} (${money(l.item.priceMinor * l.quantity, l.item.currency)})`),
    `Total: ${money(total, lines[0]!.item.currency)}`,
    ...(where.trim() ? [`Deliver to: ${where.trim()}`] : []),
  ].join("\n");
}

/** Holds what a visitor has picked. Only ids and quantities are stored, so names and prices always come from the shop. */
export function BagProvider({ shop, items, children }: { shop: Shop; items: BagItem[]; children: ReactNode }) {
  const key = `bag:${shop.id}`;
  const [held, setHeld] = useState<Record<string, number>>({});
  const [ready, setReady] = useState(false);
  const [where, setWhere] = useState("");
  const dialog = useRef<HTMLDialogElement>(null);

  useEffect(() => {
    const read = () => {
      try {
        const saved: unknown = JSON.parse(localStorage.getItem(key) ?? "{}");
        setHeld(Object.fromEntries(Object.entries(saved ?? {}).filter(([, n]) => Number.isInteger(n) && n > 0 && n <= MOST)) as Record<string, number>);
      } catch { setHeld({}); }
    };
    read();
    setReady(true);
    const other = (e: StorageEvent) => e.key === key && read();
    addEventListener("storage", other);
    return () => removeEventListener("storage", other);
  }, [key]);

  const lines = items.flatMap((item) => {
    const quantity = Math.min(held[item.id] ?? 0, item.stock ?? MOST);
    return quantity > 0 ? [{ item, quantity }] : [];
  });
  const count = lines.reduce((n, l) => n + l.quantity, 0);

  const change = useCallback((id: string, to: (now: number) => number) => {
    const stock = items.find((i) => i.id === id)?.stock ?? MOST;
    setHeld((now) => {
      const next = { ...now, [id]: Math.max(0, Math.min(to(Math.min(now[id] ?? 0, stock)), stock, MOST)) };
      if (!next[id]) delete next[id];
      try { localStorage.setItem(key, JSON.stringify(next)); } catch { /* Private browsing. The bag lasts until the page closes. */ }
      return next;
    });
  }, [items, key]);
  const open = useCallback(() => dialog.current?.showModal(), []);
  const add = useCallback((id: string, quantity = 1) => { change(id, (n) => n + quantity); open(); }, [change, open]);
  const bag = useMemo(() => ({ count, add, open, ready }), [count, add, open, ready]);

  const money = (minor: number, currency: string) => formatMoney(minor, currency, shop.decimals, shop.locale);
  const text = lines.length ? encodeURIComponent(orderText(shop, lines, where)) : "";
  const send = shop.chat ? `${shop.chat}?text=${text}` : shop.email ? `mailto:${shop.email}?subject=${encodeURIComponent(`Order for ${shop.name}`)}&body=${text}` : null;
  const step = "grid h-10 w-10 place-items-center text-lg hover:bg-(--tile) disabled:opacity-35";

  return (
    <Context.Provider value={bag}>
      {children}
      <dialog ref={dialog} aria-labelledby="bag-title" onClick={(e) => e.target === dialog.current && dialog.current.close()} className="bag m-0 ml-auto h-dvh max-h-none w-full max-w-md bg-(--page) text-(--ink) backdrop:bg-black/50">
        <div className="flex h-full flex-col">
          <div className="flex items-center justify-between px-5 py-4">
            <h2 id="bag-title" className="text-2xl">Your bag{count > 0 && ` (${count})`}</h2>
            <button type="button" onClick={() => dialog.current?.close()} className="-mr-2 min-h-11 px-2 font-medium underline underline-offset-4">Close</button>
          </div>
          {lines.length === 0 ? (
            <div className="px-5 py-10">
              <p className="text-lg">Nothing in here yet.</p>
              <button type="button" onClick={() => dialog.current?.close()} className="shop-btn mt-5">Keep looking</button>
            </div>
          ) : (
            <>
              <ul className="flex-1 divide-y divide-(--line) overflow-y-auto px-5">
                {lines.map(({ item, quantity }) => (
                  <li key={item.id} className="flex gap-4 py-4">
                    {item.image ? <img src={item.image} alt="" className="h-24 w-20 shrink-0 rounded-[min(var(--card-r),0.9rem)] object-cover" /> : <span className="h-24 w-20 shrink-0 rounded-[min(var(--card-r),0.9rem)] bg-(--shop)" />}
                    <div className="min-w-0 flex-1">
                      <p className="break-words font-medium leading-snug">{item.name}</p>
                      <p className="mt-0.5 font-semibold tabular-nums">{money(item.priceMinor * quantity, item.currency)}</p>
                      <div className="mt-2 flex items-center justify-between">
                        <div className="flex items-center overflow-hidden rounded-full border border-(--line)">
                          <button type="button" className={step} onClick={() => change(item.id, (n) => n - 1)} aria-label={`One fewer ${item.name}`}>−</button>
                          <span className="min-w-6 text-center tabular-nums" aria-live="polite">{quantity}</span>
                          <button type="button" className={step} onClick={() => change(item.id, (n) => n + 1)} disabled={quantity >= (item.stock ?? MOST)} aria-label={`One more ${item.name}`}>+</button>
                        </div>
                        <button type="button" onClick={() => change(item.id, () => 0)} className="min-h-10 text-[15px] text-(--muted) underline underline-offset-4" aria-label={`Remove ${item.name}`}>Remove</button>
                      </div>
                    </div>
                  </li>
                ))}
              </ul>
              <div className="border-t border-(--line) px-5 pb-6 pt-4">
                <label htmlFor="bag-where" className="text-[15px] font-medium">Where should it go? (optional)</label>
                <input id="bag-where" value={where} onChange={(e) => setWhere(e.target.value)} maxLength={200} autoComplete="street-address" className="mt-1.5 block min-h-12 w-full rounded-xl border border-(--line) bg-transparent px-3.5" />
                <p className="mt-4 flex justify-between font-display text-xl font-semibold tabular-nums"><span>Total</span><span>{money(lines.reduce((s, l) => s + l.item.priceMinor * l.quantity, 0), lines[0]!.item.currency)}</span></p>
                {send && <a href={send} rel="noreferrer" className="shop-btn mt-4 w-full">{shop.chat ? "Send order on WhatsApp" : "Send order by email"}</a>}
                <p className="mt-3 text-[15px] leading-snug text-(--muted)">{shop.name} will confirm delivery and how to pay.</p>
              </div>
            </>
          )}
        </div>
      </dialog>
    </Context.Provider>
  );
}

export function BagButton({ children, className }: { children: ReactNode; className: string }) {
  const { count, open } = useBag();
  return (
    <button type="button" onClick={open} aria-label={`Bag, ${count} ${count === 1 ? "item" : "items"}`} className={`relative ${className}`}>
      {children}
      {count > 0 && <span className="absolute right-0 top-0.5 grid h-5 min-w-5 place-items-center rounded-full bg-(--shop-strong) px-1 text-xs font-bold tabular-nums text-white">{count}</span>}
    </button>
  );
}

export function AddButton({ id, name, className, children }: { id: string; name: string; className: string; children?: ReactNode }) {
  const { add, ready } = useBag();
  return (
    <button type="button" disabled={!ready} onClick={() => add(id)} aria-label={`Add ${name} to bag`} className={className}>
      {children ?? <svg viewBox="0 0 24 24" aria-hidden className="h-5 w-5" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round"><path d="M12 5v14M5 12h14" /></svg>}
    </button>
  );
}

/** Quantity and "Add to bag" on a product's own page. On a phone it stays at the bottom of the screen. */
export function Buy({ id, stock, price }: { id: string; stock: number | null; price: string }) {
  const { add, ready } = useBag();
  const [quantity, setQuantity] = useState(1);
  const most = Math.min(stock ?? MOST, MOST);
  const step = "grid h-12 w-11 place-items-center text-xl disabled:opacity-35";
  return (
    <div className="max-md:fixed max-md:inset-x-0 max-md:bottom-0 max-md:z-20 max-md:border-t max-md:border-(--line) max-md:bg-(--page) max-md:px-4 max-md:py-3 md:mt-7">
      <div className="flex gap-3">
        <div className="flex shrink-0 items-center rounded-full border border-(--line)">
          <button type="button" className={step} aria-label="One fewer" disabled={quantity <= 1} onClick={() => setQuantity(quantity - 1)}>−</button>
          <span className="min-w-5 text-center font-medium tabular-nums" aria-live="polite">{quantity}</span>
          <button type="button" className={step} aria-label="One more" disabled={quantity >= most} onClick={() => setQuantity(quantity + 1)}>+</button>
        </div>
        <button type="button" disabled={!ready} onClick={() => { add(id, quantity); setQuantity(1); }} className="shop-btn flex-1 !px-4">Add to bag<span className="ml-2 tabular-nums opacity-80 md:hidden">{price}</span></button>
      </div>
    </div>
  );
}
