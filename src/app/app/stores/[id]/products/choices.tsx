"use client";
import { useState } from "react";

export interface Row { choices: string[]; price: string; stock: string; minutes: string }
const split = (text: string) => { const seen = new Set<string>(); return text.split(",").map((v) => v.replace(/\s+/g, " ").trim()).filter((v) => v && !seen.has(v.toLowerCase()) && seen.add(v.toLowerCase())); };
const keyOf = (choices: string[]) => choices.join("\n");

/** Sizes, colours and the like. The seller types each list once and gets a row for every combination. */
export function Choices({ currency, options, saved, error, service, timed }: { service?: boolean; /** Each kind can take its own time. */ timed?: boolean; currency: string; options: string[]; saved: Row[]; error?: string }) {
  const [lists, setLists] = useState(() => options.map((name, i) => ({ name, values: [...new Set(saved.map((r) => r.choices[i]!))].join(", ") })));
  const [typed, setTyped] = useState<Record<string, { price: string; stock: string; minutes: string }>>(() => Object.fromEntries(saved.map((r) => [keyOf(r.choices), r])));
  const combine = (of: typeof lists) => of.reduce<string[][]>((all, list) => all.flatMap((row) => split(list.values).map((v) => [...row, v])), [[]]).filter((r) => r.length === of.length && r.length);
  const [off, setOff] = useState(() => new Set(saved.length ? combine(options.map((name, i) => ({ name, values: [...new Set(saved.map((r) => r.choices[i]!))].join(", ") }))).map(keyOf).filter((k) => !saved.some((r) => keyOf(r.choices) === k)) : []));
  const rows = combine(lists);
  const on = rows.filter((r) => !off.has(keyOf(r)));
  const of = (key: string) => typed[key] ?? { price: "", stock: "", minutes: "" };
  const set = (key: string, part: Partial<{ price: string; stock: string; minutes: string }>) => setTyped({ ...typed, [key]: { ...of(key), ...part } });
  const change = (i: number, part: Partial<{ name: string; values: string }>) => setLists(lists.map((l, n) => (n === i ? { ...l, ...part } : l)));
  const flip = (key: string) => { const next = new Set(off); if (!next.delete(key)) next.add(key); setOff(next); };
  if (!lists.length)
    return <button type="button" className="link py-2" onClick={() => setLists([{ name: service ? "Type" : "Size", values: "" }])}>{service ? "There is more than one kind, like basic and full" : "It comes in sizes, colours or other choices"}</button>;
  return (
    <fieldset className="border-2 border-line p-5">
      <legend className="px-2 font-display text-lg font-medium">{service ? "Kinds" : "Sizes, colours and other choices"}</legend>
      <input type="hidden" name="variants" value={JSON.stringify({ options: lists.map((l) => l.name), rows: on.map((r) => { const was = saved.find((s) => keyOf(s.choices) === keyOf(r))?.stock; return { choices: r, price: of(keyOf(r)).price, stock: of(keyOf(r)).stock.trim(), minutes: timed ? of(keyOf(r)).minutes.trim() : "", ...(was === undefined ? {} : { stockWas: was }) }; }) })} />
      <div className="space-y-4">
        {lists.map((list, i) => (
          <div key={i} className="grid gap-3 sm:grid-cols-[9rem_1fr_auto] sm:items-end">
            <label className="font-medium">Choice<input value={list.name} onChange={(e) => change(i, { name: e.target.value })} maxLength={30} className="input mt-1.5" placeholder={service ? "Type" : "Size"} /></label>
            <label className="font-medium">What is there? Put a comma between each<input value={list.values} onChange={(e) => change(i, { values: e.target.value })} maxLength={600} className="input mt-1.5" placeholder={service ? "Basic, Full" : i ? "Black, Red" : "Small, Medium, Large"} /></label>
            <button type="button" className="link py-3 text-left" onClick={() => setLists(lists.filter((_, n) => n !== i))}>Remove<span className="sr-only"> {list.name}</span></button>
          </div>
        ))}
        {lists.length < 2 && <button type="button" className="link py-1" onClick={() => setLists([...lists, { name: "Colour", values: "" }])}>Add another choice{service ? "" : ", like colour"}</button>}
      </div>
      {error && <p role="alert" className="mt-3 font-semibold text-red">{error}</p>}
      {rows.length > 0 && (
        <ul className="mt-5 divide-y divide-line border-t border-line">
          {rows.map((r) => {
            const key = keyOf(r), name = r.join(", "), gone = off.has(key);
            return (
              <li key={key} className="flex flex-wrap items-center gap-x-3 gap-y-2 py-3">
                <span className={`min-w-28 flex-1 font-medium ${gone ? "text-soft line-through" : ""}`}>{name}</span>
                {!gone && <><span aria-hidden="true" className="basis-full text-[15px] text-soft sm:hidden">{timed ? "Price, then how many minutes it takes" : service ? "Price" : "Price, then how many in stock"}</span><input value={of(key).price} onChange={(e) => set(key, { price: e.target.value })} inputMode="decimal" aria-label={`Price of ${name} (${currency})`} placeholder="Same price" className="input !w-32" />{timed && <input value={of(key).minutes} onChange={(e) => set(key, { minutes: e.target.value })} inputMode="numeric" maxLength={3} aria-label={`Minutes for ${name}`} placeholder="Minutes" className="input !w-28" />}{!service && <input value={of(key).stock} onChange={(e) => set(key, { stock: e.target.value })} inputMode="numeric" maxLength={7} aria-label={`Stock of ${name}`} placeholder="Stock" className="input !w-24" />}</>}
                <button type="button" className="link py-2 text-[15px]" onClick={() => flip(key)}>{gone ? "Add back" : "Leave out"}<span className="sr-only"> {name}</span></button>
              </li>
            );
          })}
        </ul>
      )}
      <p className="mt-3 text-[15px] text-soft">Leave a price empty if it costs the same as the others. {timed && "Leave the minutes empty if it takes as long as the others. "}{!service && "Leave stock empty if you make it to order."}</p>
    </fieldset>
  );
}
