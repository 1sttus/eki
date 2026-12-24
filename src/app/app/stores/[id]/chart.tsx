"use client";
import { useState } from "react";
import { formatMoney } from "@/lib/money";

interface Day { day: string; sales: number; orders: number }
/** Sales for each day, or each week when there are too many days to tell apart. One series, so its heading names it. */
export function SalesChart({ days, money }: { days: Day[]; money: { currency: string; decimals: number; locale: string } }) {
  const [on, setOn] = useState<number | null>(null);
  const size = days.length > 120 ? 14 : days.length > 45 ? 7 : 1;
  const bars = Array.from({ length: Math.ceil(days.length / size) }, (_, i) => {
    const part = days.slice(i * size, i * size + size);
    return { from: part[0]!.day, to: part.at(-1)!.day, sales: part.reduce((n, d) => n + d.sales, 0), orders: part.reduce((n, d) => n + d.orders, 0) };
  });
  const show = (minor: number, short = false) => short
    ? new Intl.NumberFormat(money.locale, { style: "currency", currency: money.currency, currencyDisplay: "narrowSymbol", notation: "compact", maximumFractionDigits: 1, minimumFractionDigits: 0 }).format(minor / 10 ** money.decimals)
    : formatMoney(minor, money.currency, money.decimals, money.locale);
  const name = (day: string) => new Intl.DateTimeFormat(money.locale, { day: "numeric", month: "short", timeZone: "UTC" }).format(new Date(day));
  const label = (b: { from: string; to: string }) => (b.from === b.to ? name(b.from) : `${name(b.from)} to ${name(b.to)}`);
  const top = Math.max(...bars.map((b) => b.sales));
  // A round number a little above the tallest bar.
  const unit = 10 ** Math.floor(Math.log10(Math.max(top, 1)));
  const max = [1, 2, 2.5, 5, 10].map((n) => n * unit).find((n) => n >= top) ?? top;
  const shown = on === null ? null : bars[on];
  return (
    <figure>
      <p className="h-7 text-[15px]" aria-live="polite">{shown ? <><strong className="tabular-nums">{show(shown.sales)}</strong> from {shown.orders} {shown.orders === 1 ? "order" : "orders"}, {label(shown)}</> : <span className="text-soft">Point at or tap a bar for its figures.</span>}</p>
      <div className="mt-2 grid grid-cols-[auto_1fr] gap-x-3">
        <div aria-hidden className="flex h-44 flex-col justify-between text-right text-[13px] leading-none tabular-nums text-soft"><span>{show(max, true)}</span><span>{show(max / 2, true)}</span><span>0</span></div>
        <div className="relative flex h-44 items-end justify-center gap-0.5 border-b border-soft bg-[linear-gradient(var(--color-line),var(--color-line)),linear-gradient(var(--color-line),var(--color-line))] bg-[length:100%_1px] bg-[position:0_0,0_50%] bg-no-repeat" onPointerLeave={() => setOn(null)}>
          {bars.map((b, i) => (
            <button key={b.from} type="button" tabIndex={-1} aria-hidden onPointerEnter={() => setOn(i)} onClick={() => setOn(i)} className="flex h-full min-w-0 max-w-10 flex-1 items-end">
              <span className={`block w-full rounded-t-[4px] ${on === null || on === i ? "bg-cobalt" : "bg-cobalt/40"}`} style={{ height: `${(b.sales / max) * 100}%` }} />
            </button>
          ))}
        </div>
        <div aria-hidden className="col-start-2 mt-1.5 flex justify-between text-[13px] text-soft"><span>{name(bars[0]!.from)}</span>{bars.length > 1 && <span>{name(bars.at(-1)!.to)}</span>}</div>
      </div>
      <details className="mt-3">
        <summary className="link cursor-pointer text-[15px]">See the figures as a table</summary>
        <div className="mt-3 max-h-72 overflow-y-auto"><table className="w-full text-left tabular-nums"><thead><tr><th className="py-1.5">When</th><th>Orders</th><th className="text-right">Sales</th></tr></thead><tbody className="divide-y divide-line">{bars.map((b) => <tr key={b.from}><td className="py-1.5">{label(b)}</td><td>{b.orders}</td><td className="text-right">{show(b.sales)}</td></tr>)}</tbody></table></div>
      </details>
    </figure>
  );
}
