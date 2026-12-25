"use client";
import { useRef, useState, type FormEvent } from "react";
import { Field, Notice, Tile } from "@/components/ui";
import { formatMoney } from "@/lib/money";
import { recordSale } from "@/modules/stores/business-actions";

interface Goods { product: string; variant: string | null; name: string; choices: string; priceMinor: number; stock: number | null; image: string | null }
const ways = [["cash", "Cash"], ["transfer", "Bank transfer"], ["card", "Card machine"]] as const;
const idOf = (g: Goods) => `${g.product}.${g.variant ?? ""}`;

export function SaleForm({ storeId, goods, money }: { storeId: string; goods: Goods[]; money: { currency: string; decimals: number; locale: string } }) {
  const [q, setQ] = useState("");
  const [held, setHeld] = useState<Record<string, number>>({});
  const [method, setMethod] = useState<string>("cash");
  const [busy, setBusy] = useState(false);
  const [problem, setProblem] = useState<{ error?: string; fields?: Record<string, string> }>({});
  const attempt = useRef("");
  const show = (minor: number) => formatMoney(minor, money.currency, money.decimals, money.locale);
  const words = q.toLowerCase().split(/\s+/).filter(Boolean);
  const shown = goods.filter((g) => words.every((w) => `${g.name} ${g.choices}`.toLowerCase().includes(w)));
  const lines = goods.flatMap((g) => (held[idOf(g)] ? [{ ...g, quantity: held[idOf(g)]! }] : []));
  const total = lines.reduce((sum, l) => sum + l.priceMinor * l.quantity, 0);
  const change = (g: Goods, by: number) => {
    // Something different is being sold, so it is not the sale that was sent before.
    attempt.current = "";
    setHeld((now) => ({ ...now, [idOf(g)]: Math.max(0, Math.min((now[idOf(g)] ?? 0) + by, g.stock ?? 99, 99)) }));
  };
  const submit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (busy || !lines.length) return;
    const form = new FormData(event.currentTarget);
    setBusy(true);
    attempt.current ||= crypto.randomUUID();
    try {
      const result = await recordSale(storeId, {
        attempt: attempt.current, method, expectedMinor: total, name: String(form.get("name")), phone: String(form.get("phone")),
        lines: lines.map((l) => ({ product: l.product, variant: l.variant, quantity: l.quantity })),
      });
      if (result.go) return window.location.assign(result.go);
      setProblem(result);
    } catch {
      setProblem({ error: "No connection. Check your internet, then try again. The sale is only saved once." });
    }
    setBusy(false);
  };
  const step = "grid h-11 w-11 place-items-center text-xl hover:bg-sheet disabled:opacity-35";
  return (
    <form onSubmit={submit} className="grid gap-10 xl:grid-cols-[minmax(0,1fr)_22rem]">
      <section className="min-w-0">
        <h2 className="mb-3 text-2xl">What did you sell?</h2>
        {goods.length > 8 && <input type="search" value={q} onChange={(e) => setQ(e.target.value)} onKeyDown={(e) => e.key === "Enter" && e.preventDefault()} placeholder="Find a product" aria-label="Find a product" className="input mb-4 max-w-md" />}
        <ul className="divide-y divide-line border-y border-line">
          {shown.map((g) => {
            const n = held[idOf(g)] ?? 0, name = g.choices ? `${g.name}, ${g.choices}` : g.name;
            return (
              <li key={idOf(g)} className="flex items-center gap-4 py-3">
                {g.image ? <img src={`/stores/${storeId}/media/${g.image}`} alt="" loading="lazy" className="h-14 w-14 shrink-0 rounded-md object-cover" /> : <Tile name={g.name} className="h-14 w-14 shrink-0 rounded-md" />}
                <span className="min-w-0 flex-1"><span className="block break-words font-medium leading-snug">{name}</span><span className="text-[15px] tabular-nums text-soft">{show(g.priceMinor)}{g.stock !== null && `, ${g.stock ? `${g.stock} left` : "sold out"}`}</span></span>
                <span className="flex shrink-0 items-center overflow-hidden rounded-full border-2 border-line">
                  <button type="button" className={step} disabled={!n} onClick={() => change(g, -1)} aria-label={`One fewer ${name}`}>−</button>
                  <span className="min-w-7 text-center font-medium tabular-nums" aria-live="polite">{n}</span>
                  <button type="button" className={step} disabled={n >= Math.min(g.stock ?? 99, 99)} onClick={() => change(g, 1)} aria-label={`One more ${name}`}>+</button>
                </span>
              </li>
            );
          })}
        </ul>
        {!shown.length && <p className="mt-4 text-soft">No product matches that.</p>}
      </section>
      <section className="space-y-5 self-start rounded-lg bg-sheet p-5 xl:sticky xl:top-6">
        {problem.error && <Notice tone="bad">{problem.error}</Notice>}
        <Field label="Customer's name (optional)" name="name" maxLength={80} autoComplete="off" error={problem.fields?.name} />
        <Field label="Customer's phone (optional)" name="phone" type="tel" maxLength={20} autoComplete="off" error={problem.fields?.phone} hint="Lets you send the receipt on WhatsApp." />
        <fieldset>
          <legend className="mb-1.5 font-medium">How did they pay?</legend>
          <div className="flex flex-wrap gap-2">{ways.map(([value, text]) => <label key={value} className="flex min-h-11 items-center gap-2.5 rounded-full border-2 border-line bg-white px-4 font-medium has-checked:border-ink"><input type="radio" name="method" value={value} checked={method === value} onChange={() => setMethod(value)} className="h-4 w-4 accent-cobalt" />{text}</label>)}</div>
        </fieldset>
        <p className="flex items-baseline justify-between border-t-2 border-line pt-4 font-display text-2xl font-semibold tabular-nums"><span>Total</span><span>{show(total)}</span></p>
        <button className="btn w-full" disabled={busy || !lines.length}>{busy ? "Saving" : "Save and make receipt"}</button>
        <p className="text-[15px] leading-snug text-soft">Save only once you have the money.</p>
      </section>
    </form>
  );
}
