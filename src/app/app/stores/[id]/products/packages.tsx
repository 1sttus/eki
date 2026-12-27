"use client";
import { useState } from "react";
import type { Style } from "@/modules/orders/ways";
import { styleNames, usualQuestions } from "@/modules/stores/styles";

export interface Pack { name: string; price: string; days: string; revisions: string; photos: string; minutes: string; includes: string }
const names = ["Basic", "Standard", "Premium"];
const blank = (name: string): Pack => ({ name, price: "", days: "", revisions: "1", photos: "", minutes: "", includes: "" });
const changes = [["0", "None"], ["1", "1"], ["2", "2"], ["3", "3"], ["5", "5"], ["10", "10"], ["any", "As many as it takes"]] as const;

/** Up to three packages side by side, the way people compare them. */
export function Packages({ style, currency, saved, error, turn }: { /** Goes up with each answer from the server. */ turn: number; style: Style; currency: string; saved: Pack[]; error?: string }) {
  // React puts lists back to how they first loaded once a form has been answered, so this one is made again each time.
  const [packs, setPacks] = useState<Pack[]>(saved.length ? saved : [blank(names[0]!)]);
  const set = (i: number, part: Partial<Pack>) => setPacks(packs.map((p, n) => (n === i ? { ...p, ...part } : p)));
  const free = names.find((n) => !packs.some((p) => p.name.trim().toLowerCase() === n.toLowerCase())) ?? "";
  return (
    <fieldset className="border-2 border-line p-5">
      <legend className="px-2 font-display text-lg font-medium">Packages</legend>
      <input type="hidden" name="packages" value={JSON.stringify(packs)} />
      <p className="mb-4 text-[15px] text-soft">Offer one, two or three. Customers compare them side by side, and your shop shows the lowest price.</p>
      {error && <p role="alert" className="mb-4 font-semibold text-red">{error}</p>}
      <div className={`grid gap-4 ${packs.length === 3 ? "lg:grid-cols-3" : packs.length === 2 ? "sm:grid-cols-2" : ""}`}>
        {packs.map((p, i) => {
          const box = (label: string, key: keyof Pack, more: React.InputHTMLAttributes<HTMLInputElement> = {}) => <label className="block font-medium">{label}<input value={p[key]} onChange={(e) => set(i, { [key]: e.target.value })} className="input mt-1.5" {...more} /></label>;
          return (
            <div key={i} role="group" aria-label={p.name || `Package ${i + 1}`} className="space-y-3 border-t-4 border-market bg-sheet p-4">
              {box("Name", "name", { maxLength: 40 })}
              {box(`Price (${currency})`, "price", { inputMode: "decimal" })}
              {style === "shoot" && <div className="grid grid-cols-2 gap-3">{box("Session, in minutes", "minutes", { inputMode: "numeric", maxLength: 3 })}{box("Finished pictures", "photos", { inputMode: "numeric", maxLength: 4 })}</div>}
              <div className="grid grid-cols-2 gap-3">
                {box("Ready in, days", "days", { inputMode: "numeric", maxLength: 3 })}
                <label className="block font-medium">Changes included<select key={turn} defaultValue={p.revisions} onChange={(e) => set(i, { revisions: e.target.value })} className="input mt-1.5">{changes.map(([v, t]) => <option key={v} value={v}>{t}</option>)}{!changes.some(([v]) => v === p.revisions) && <option value={p.revisions}>{p.revisions}</option>}</select></label>
              </div>
              <label className="block font-medium">What is included<textarea value={p.includes} onChange={(e) => set(i, { includes: e.target.value })} rows={4} maxLength={900} className="input mt-1.5" placeholder={style === "shoot" ? "Two outfits\nOnline gallery" : "One idea\nPNG and PDF files"} /></label>
              <p className="text-[15px] text-soft">One thing on each line.</p>
              {packs.length > 1 && <button type="button" className="link py-2" onClick={() => setPacks(packs.filter((_, n) => n !== i))}>Remove<span className="sr-only"> {p.name}</span></button>}
            </div>
          );
        })}
      </div>
      {packs.length < 3 && <button type="button" className="btn-quiet mt-4" onClick={() => setPacks([...packs, blank(free)])}>Add another package</button>}
    </fieldset>
  );
}

/** What the seller needs to know before they start. The usual ones for their trade are a tap away. */
export function Questions({ kind, initial, error }: { kind: string; initial: string; error?: string }) {
  const [text, setText] = useState(initial);
  const usual = usualQuestions[kind];
  return (
    <div>
      <label htmlFor="questions" className="mb-1.5 block font-medium">Questions for the customer (optional)</label>
      <textarea id="questions" name="questions" rows={4} value={text} onChange={(e) => setText(e.target.value)} maxLength={1000} className="input" aria-invalid={Boolean(error)} aria-describedby="questions-about" />
      <p id="questions-about" className={`mt-1.5 text-[15px] ${error ? "font-semibold text-red" : "text-soft"}`}>{error ?? "One on each line, up to six. They are answered when the order is placed, so you can start at once."}</p>
      {usual && !text.trim() && <button type="button" className="link py-2" onClick={() => setText(usual.join("\n"))}>Use the usual questions for this work</button>}
    </div>
  );
}

export function HowOrdered({ value, turn, onPick }: { value: Style | ""; turn: number; onPick: (style: Style | "") => void }) {
  return (
    <fieldset key={turn}>
      <legend className="mb-1.5 font-medium">How do customers order it?</legend>
      <div className="grid gap-3 sm:grid-cols-2">
        {(["visit", "project", "shoot", ""] as const).map((s) => (
          <label key={s} className="flex cursor-pointer items-start gap-3 border-2 border-line px-4 py-3 hover:border-ink has-checked:border-market-deep has-checked:bg-sheet has-focus-visible:outline-3 has-focus-visible:outline-market-deep">
            <input type="radio" name="style" value={s} checked={value === s} onChange={() => onPick(s)} className="mt-0.5 h-5 w-5 shrink-0 accent-market-deep" />
            <span><span className="block font-semibold">{styleNames[s][0]}</span><span className="block text-[15px] leading-snug text-soft">{styleNames[s][1]}</span></span>
          </label>
        ))}
      </div>
    </fieldset>
  );
}
