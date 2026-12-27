"use client";
import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState, type ReactNode, type TouchEvent } from "react";
import { formatMoney } from "@/lib/money";
import { countBags, isId, MOST, parseBags, withBag } from "@/lib/bags";
import { readBags, saveBag, useBagText } from "@/lib/use-bags";
import type { ServiceAt, Style } from "@/modules/orders/ways";
import { writeBag } from "@/modules/orders/bag-link";

/** `id` is the product, or the product and its chosen size or colour as "product.variant". */
export interface BagItem { id: string; product: string; variant: string | null; name: string; choices: string; priceMinor: number; currency: string; stock: number | null; image: string | null; serviceAt: ServiceAt | null; style: Style | null }
interface Shop { id: string; name: string; chat: string | null; email: string | null; decimals: number; locale: string; checkout: string | null; /** Whether goods can be collected or delivered yet. Services need neither. */ sends?: boolean; /** The page with every shop's cart on it. */ carts?: string }
export interface BagLine { item: BagItem; quantity: number }
interface Bag { count: number; lines: BagLine[]; clear: () => void; add: (id: string, quantity?: number) => void; open: () => void; ready: boolean; /** A message to the shop ordering just this, or null when it has no number or email. */ message: (id: string, quantity: number) => string | null }

const Context = createContext<Bag>({ count: 0, lines: [], clear: () => {}, add: () => {}, open: () => {}, ready: false, message: () => null });
export const useBag = () => useContext(Context);

type OrderLine = { item: Pick<BagItem, "name" | "choices" | "priceMinor" | "currency" | "serviceAt">; quantity: number };
const named = (item: Pick<BagItem, "name" | "choices">) => (item.choices ? `${item.name}, ${item.choices}` : item.name);
export function orderText(shop: Pick<Shop, "name" | "decimals" | "locale">, lines: OrderLine[], where: string) {
  const money = (minor: number, currency: string) => formatMoney(minor, currency, shop.decimals, shop.locale);
  const total = lines.reduce((sum, l) => sum + l.item.priceMinor * l.quantity, 0);
  return [
    `Hello ${shop.name}, I would like to ${lines.every((l) => l.item.serviceAt) ? "book" : "order"}:`,
    ...lines.map((l) => `${l.quantity} x ${named(l.item)} (${money(l.item.priceMinor * l.quantity, l.item.currency)})`),
    `Total: ${money(total, lines[0]!.item.currency)}`,
    ...(where.trim() ? [`Deliver to: ${where.trim()}`] : []),
  ].join("\n");
}

/**
 * Holds what a visitor has picked. `start` is a bag brought from the shop to the checkout, which is on another address
 * and so cannot read what the shop saved. Only ids and quantities are stored, so names and
 * prices always come from the shop.
 */
export function BagProvider({ shop, items, start, children }: { shop: Shop; items: BagItem[]; start?: Record<string, number>; children: ReactNode }) {
  // A preview and a checkout keep their own bag. A shop's bag is shared with the rest of èki.
  const shared = !start && isId(shop.id);
  const text = useBagText();
  const [own, setOwn] = useState<Record<string, number>>(start ?? {});
  const held = useMemo(() => (shared ? (parseBags(text)[shop.id] ?? {}) : own), [shared, text, shop.id, own]);
  const elsewhere = useMemo(() => (shared ? countBags(withBag(parseBags(text), shop.id, {})) : 0), [shared, text, shop.id]);
  const [ready, setReady] = useState(false);
  const [where, setWhere] = useState("");
  const dialog = useRef<HTMLDialogElement>(null);
  // On a phone the cart is a sheet. Pulling its top down puts it away.
  const pull = useRef(0);
  const drag = {
    onTouchStart: (e: TouchEvent) => { pull.current = e.touches[0]!.clientY; },
    onTouchMove: (e: TouchEvent) => { if (innerWidth < 768 && dialog.current) dialog.current.style.translate = `0 ${Math.max(0, e.touches[0]!.clientY - pull.current)}px`; },
    onTouchEnd: (e: TouchEvent) => { if (!dialog.current) return; dialog.current.style.translate = ""; if (innerWidth < 768 && e.changedTouches[0]!.clientY - pull.current > 90) dialog.current.close(); },
  };

  useEffect(() => {
    if (shared) try {
      // Bags used to be kept by each shop's own address. Bring one over the first time it is seen.
      const old = localStorage.getItem(`bag:${shop.id}`);
      if (old && !readBags()[shop.id]) saveBag(shop.id, JSON.parse(old));
      localStorage.removeItem(`bag:${shop.id}`);
    } catch { /* Nothing worth keeping. */ }
    setReady(true);
    // The market links here to open the bag.
    if (location.hash === "#cart") dialog.current?.showModal();
  }, [shared, shop.id]);

  const lines = useMemo(() => items.flatMap((item) => {
    const quantity = Math.min(held[item.id] ?? 0, item.stock ?? MOST);
    return quantity > 0 ? [{ item, quantity }] : [];
  }), [items, held]);
  const put = useCallback((next: Record<string, number>) => (shared ? saveBag(shop.id, next) : setOwn(next)), [shared, shop.id]);
  const clear = useCallback(() => put({}), [put]);
  const count = lines.reduce((n, l) => n + l.quantity, 0);

  const change = useCallback((id: string, to: (now: number) => number) => {
    const stock = items.find((i) => i.id === id)?.stock ?? MOST;
    const now = shared ? (readBags()[shop.id] ?? {}) : own;
    const next = { ...now, [id]: Math.max(0, Math.min(to(Math.min(now[id] ?? 0, stock)), stock, MOST)) };
    if (!next[id]) delete next[id];
    put(next);
  }, [items, shared, own, put, shop.id]);
  const open = useCallback(() => dialog.current?.showModal(), []);
  const add = useCallback((id: string, quantity = 1) => { change(id, (n) => n + quantity); open(); }, [change, open]);
  const write = useCallback((of: BagLine[], to: string) => {
    if (!of.length) return null;
    const text = encodeURIComponent(orderText(shop, of, to));
    return shop.chat ? `${shop.chat}?text=${text}` : shop.email ? `mailto:${shop.email}?subject=${encodeURIComponent(`Order for ${shop.name}`)}&body=${text}` : null;
  }, [shop]);
  const message = useCallback((id: string, quantity: number) => { const item = items.find((i) => i.id === id); return item ? write([{ item, quantity }], "") : null; }, [items, write]);
  const bag = useMemo(() => ({ count, lines, clear, add, open, ready, message }), [count, lines, clear, add, open, ready, message]);

  const money = (minor: number, currency: string) => formatMoney(minor, currency, shop.decimals, shop.locale);
  const send = write(lines, where);
  const services = lines.length > 0 && lines.every((l) => l.item.serviceAt);
  const checkout = shop.sends !== false || services ? shop.checkout : null;
  const step = "grid h-10 w-10 place-items-center text-lg hover:bg-(--tile) disabled:opacity-35";

  return (
    <Context.Provider value={bag}>
      {children}
      <dialog ref={dialog} aria-labelledby="bag-title" onClick={(e) => e.target === dialog.current && dialog.current.close()} className="bag m-0 ml-auto h-dvh max-h-none w-full max-w-md max-md:mt-auto max-md:h-[88dvh] max-md:max-w-none max-md:rounded-t-[min(var(--card-r),1.25rem)] bg-(--page) text-(--ink) backdrop:bg-black/50">
        <div className="flex h-full flex-col">
          <div {...drag} className="relative flex touch-none items-center justify-between px-5 py-4 max-md:pt-6"><span aria-hidden className="absolute left-1/2 top-2 h-1 w-10 -translate-x-1/2 rounded-full bg-(--line) md:hidden" />
            <h2 id="bag-title" className="text-2xl">Your cart{count > 0 && ` (${count})`}</h2>
            <button type="button" onClick={() => dialog.current?.close()} className="-mr-2 min-h-11 px-2 font-medium underline underline-offset-4">Close</button>
          </div>
          {shop.carts && elsewhere > 0 && <a href={shop.carts} className="mx-5 mb-2 flex min-h-11 items-center justify-between gap-3 bg-(--tile) px-4 py-2.5 font-medium underline-offset-4 hover:underline">{elsewhere} more from other shops on èki<span aria-hidden>›</span></a>}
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
                      {item.choices && <p className="text-[15px] text-(--muted)">{item.choices}</p>}
                      <p className="mt-0.5 font-semibold tabular-nums">{money(item.priceMinor * quantity, item.currency)}</p>
                      <div className="mt-2 flex items-center justify-between">
                        <div className="flex items-center overflow-hidden rounded-full border border-(--line)">
                          <button type="button" className={step} onClick={() => change(item.id, (n) => n - 1)} aria-label={`One fewer ${named(item)}`}>−</button>
                          <span className="min-w-6 text-center tabular-nums" aria-live="polite">{quantity}</span>
                          <button type="button" className={step} onClick={() => change(item.id, (n) => n + 1)} disabled={quantity >= (item.stock ?? MOST)} aria-label={`One more ${named(item)}`}>+</button>
                        </div>
                        <button type="button" onClick={() => change(item.id, () => 0)} className="min-h-10 text-[15px] text-(--muted) underline underline-offset-4" aria-label={`Remove ${named(item)}`}>Remove</button>
                      </div>
                    </div>
                  </li>
                ))}
              </ul>
              <div className="border-t border-(--line) px-5 pb-[calc(1.5rem+env(safe-area-inset-bottom))] pt-4">
                {!checkout && <>
                  <label htmlFor="bag-where" className="text-[15px] font-medium">Where should it go? (optional)</label>
                  <input id="bag-where" value={where} onChange={(e) => setWhere(e.target.value)} maxLength={200} autoComplete="street-address" className="mt-1.5 block min-h-12 w-full rounded-xl border border-(--line) bg-transparent px-3.5" />
                </>}
                <p className="mt-4 flex justify-between font-display text-xl font-semibold tabular-nums"><span>Total</span><span>{money(lines.reduce((s, l) => s + l.item.priceMinor * l.quantity, 0), lines[0]!.item.currency)}</span></p>
                {checkout && <a href={`${checkout}?bag=${writeBag(lines.map((l) => [l.item.id, l.quantity]))}`} className="shop-btn mt-4 w-full">Check out</a>}
                {send && <a href={send} rel="noreferrer" className={`${checkout ? "shop-btn-quiet mt-2.5" : "shop-btn mt-4"} w-full`}>{services ? "Book" : "Order"} {shop.chat ? "on WhatsApp" : "by email"}</a>}
                <p className="mt-3 text-[15px] leading-snug text-(--muted)">{checkout ? `Check out here to follow it on èki${services ? "" : " and see the delivery cost first"}${send ? ", or send it straight to the shop" : ""}.` : `${shop.name} will confirm ${services ? "the time" : "delivery"} and how to pay.`}</p>
              </div>
            </>
          )}
        </div>
      </dialog>
    </Context.Provider>
  );
}

export function BagButton({ children, className, badge = "right-0 top-0.5" }: { children: ReactNode; className: string; badge?: string }) {
  const { count, open } = useBag();
  return (
    <button type="button" onClick={open} aria-label={`Cart, ${count} ${count === 1 ? "item" : "items"}`} className={`relative ${className}`}>
      {children}
      {count > 0 && <span className={`absolute ${badge} grid h-5 min-w-5 place-items-center rounded-full bg-(--shop-strong) px-1 text-xs font-bold tabular-nums text-white`}>{count}</span>}
    </button>
  );
}

export function AddButton({ id, name, className, children }: { id: string; name: string; className: string; children?: ReactNode }) {
  const { add, ready } = useBag();
  return (
    <button type="button" disabled={!ready} onClick={() => add(id)} aria-label={`Add ${name} to cart`} className={className}>
      {children ?? <svg viewBox="0 0 24 24" aria-hidden className="h-5 w-5" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round"><path d="M12 5v14M5 12h14" /></svg>}
    </button>
  );
}

const ChatMark = () => <svg viewBox="0 0 24 24" aria-hidden className="mr-2 h-5 w-5" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round"><path d="M4 20l1.3-4A8 8 0 1 1 8.3 19L4 20Z" /></svg>;

export interface Choice { id: string; choices: string[]; stock: number | null; price: string }

/** Size, colour, quantity and "Add to cart" on a product's own page. On a phone the button stays at the bottom of the screen. */
export function Buy({ id, stock, price, options, choices, service, chat }: { service: boolean; chat: boolean; id: string; stock: number | null; price: string; options: string[]; choices: Choice[] }) {
  const { add, ready, message } = useBag();
  const [quantity, setQuantity] = useState(1);
  const [picked, setPicked] = useState<string[]>(() => (choices.length === 1 ? choices[0]!.choices : []));
  const [asked, setAsked] = useState(false);
  const box = useRef<HTMLDivElement>(null);
  const chosen = choices.find((c) => c.choices.every((v, i) => v === picked[i]));
  const missing = choices.length > 0 && !chosen;
  const left = chosen ? chosen.stock : stock;
  const most = missing ? MOST : Math.min(left ?? MOST, MOST);
  const amount = Math.min(quantity, Math.max(most, 1));
  const varied = new Set(choices.map((c) => c.price)).size > 1;
  const step = "grid h-12 w-11 place-items-center text-xl disabled:opacity-35";
  const remind = () => {
    setAsked(true);
    // On a phone the choices are often out of sight when this is tapped.
    box.current?.scrollIntoView({ block: "nearest", behavior: matchMedia("(prefers-reduced-motion: reduce)").matches ? "auto" : "smooth" });
  };
  const send = missing || chosen?.stock === 0 ? null : message(chosen ? `${id}.${chosen.id}` : id, amount);
  const words = <><ChatMark />{service ? "Book on WhatsApp" : "Order on WhatsApp"}</>;
  const choose = (at: number, value: string) => {
    const next = options.map((_, i) => (i === at ? value : (picked[i] ?? "")));
    // Keep the other choice only if the two go together.
    const fits = choices.some((c) => c.stock !== 0 && c.choices.every((v, i) => !next[i] || v === next[i]));
    setPicked(fits ? next : options.map((_, i) => (i === at ? value : "")));
  };
  return (
    <>
      <div ref={box} className="scroll-mb-28 scroll-mt-24">
      {options.map((option, at) => {
        const values = [...new Set(choices.map((c) => c.choices[at]!))];
        return (
          <fieldset key={option} className="mt-6">
            <legend className="mb-2 font-medium">{option}</legend>
            <div className="flex flex-wrap gap-2">
              {values.map((value) => {
                const some = choices.some((c) => c.choices[at] === value && c.stock !== 0);
                return (
                  <label key={value} className="relative cursor-pointer has-disabled:cursor-default">
                    <input type="radio" name={`option-${at}`} value={value} checked={picked[at] === value} disabled={!some} onChange={() => choose(at, value)} className="peer absolute inset-0 opacity-0" />
                    <span className="grid min-h-11 min-w-11 place-items-center rounded-full border border-(--line) px-4 font-medium peer-checked:border-(--ink) peer-checked:bg-(--ink) peer-checked:text-(--page) peer-focus-visible:outline-3 peer-focus-visible:outline-offset-2 peer-focus-visible:outline-(--ink) peer-disabled:text-(--muted) peer-disabled:line-through">{value}</span>
                  </label>
                );
              })}
            </div>
          </fieldset>
        );
      })}
      {asked && missing && <p role="alert" className="mt-3 font-semibold">Choose {options.filter((_, i) => !picked[i]).map((o) => o.toLowerCase()).join(" and ") || "another combination"} first.</p>}
      </div>
      {chosen && (varied || (chosen.stock !== null && chosen.stock <= 5)) && (
        <p className="mt-4 font-medium" aria-live="polite">{varied && <span className="mr-3 font-display text-xl font-semibold tabular-nums">{chosen.price}</span>}{chosen.stock === 0 ? "Sold out" : chosen.stock !== null && chosen.stock <= 5 ? `Only ${chosen.stock} left` : ""}</p>
      )}
      <div className="max-md:fixed max-md:inset-x-0 max-md:bottom-0 max-md:z-20 max-md:border-t max-md:border-(--line) max-md:bg-(--page) max-md:px-4 max-md:pb-[calc(0.75rem+env(safe-area-inset-bottom))] max-md:pt-3 md:mt-7">
        <div className="flex gap-3">
          <div className="flex shrink-0 items-center rounded-full border border-(--line)">
            <button type="button" className={step} aria-label="One fewer" disabled={amount <= 1} onClick={() => setQuantity(amount - 1)}>−</button>
            <span className="min-w-5 text-center font-medium tabular-nums" aria-live="polite">{amount}</span>
            <button type="button" className={step} aria-label="One more" disabled={amount >= most} onClick={() => setQuantity(amount + 1)}>+</button>
          </div>
          <button type="button" disabled={!ready || chosen?.stock === 0} onClick={() => {
            if (missing) return remind();
            add(chosen ? `${id}.${chosen.id}` : id, amount);
            setQuantity(1);
          }} className="shop-btn flex-1 !px-4">{service ? "Book this" : "Add to cart"}<span className="ml-2 tabular-nums opacity-80 md:hidden">{chosen?.price ?? price}</span></button>
        </div>
      </div>
      {chat && (send ? <a href={send} rel="noreferrer" className="shop-btn-quiet mt-5 w-full md:mt-3">{words}</a> : <button type="button" disabled={!ready} onClick={remind} className="shop-btn-quiet mt-5 w-full md:mt-3">{words}</button>)}
    </>
  );
}
