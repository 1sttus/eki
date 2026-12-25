"use client";
import { useEffect, useRef, useState, type FormEvent } from "react";
import type { Answer, Said } from "@/modules/marketplace/assistant";

type Turn = { question: string; answer?: Answer; error?: string };

/** Ask in your own words. Without JavaScript the box is an ordinary search. */
export function Assistant({ ideas }: { ideas: string[] }) {
  const [turns, setTurns] = useState<Turn[]>([]);
  const [text, setText] = useState("");
  const [busy, setBusy] = useState(false);
  const newest = useRef<HTMLLIElement>(null);
  const started = turns.length > 0;
  useEffect(() => { if (started) newest.current?.scrollIntoView({ block: "nearest", behavior: matchMedia("(prefers-reduced-motion: reduce)").matches ? "auto" : "smooth" }); }, [turns, started]);

  const ask = async (question: string) => {
    question = question.trim();
    if (busy || question.length < 2) return;
    const before: Said[] = turns.flatMap((t): Said[] => (t.answer ? [{ who: "me", text: t.question }, { who: "eki", text: [t.answer.reply, ...t.answer.goods.map((g) => `[showed ${g.name}, ${g.price}, ${g.shop}]`)].join(" ").slice(0, 900) }] : [])).slice(-6);
    const at = turns.length;
    const finish = (part: Partial<Turn>) => setTurns((now) => now.map((t, i) => (i === at ? { ...t, ...part } : t)));
    setText("");
    setBusy(true);
    setTurns((now) => [...now, { question }]);
    try {
      const response = await fetch("/ask", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ question, before }) });
      const said = (await response.json()) as Answer & { error?: string };
      finish(response.ok ? { answer: said } : { error: said.error ?? "That did not work. Try again." });
    } catch {
      finish({ error: "No connection. Check your internet and try again." });
    }
    setBusy(false);
  };
  const submit = (event: FormEvent) => { event.preventDefault(); void ask(text); };
  const last = turns.at(-1)?.answer;
  const chips = started ? (busy ? [] : (last?.more ?? [])) : ideas;
  return (
    <div>
      {started && (
        <ol className="mb-5 max-h-[34rem] space-y-6 overflow-y-auto rounded-lg bg-white p-4 md:p-6" aria-live="polite" aria-busy={busy}>
          {turns.map((t, i) => (
            <li key={i} ref={i === turns.length - 1 ? newest : undefined}>
              <p className="ml-auto w-fit max-w-[85%] break-words rounded-[1.25rem] rounded-br-sm bg-ink px-4 py-2.5 text-white">{t.question}</p>
              {t.error && <p role="alert" className="mt-3 font-semibold text-red">{t.error}</p>}
              {!t.answer && !t.error && <p className="mt-4 text-soft">Looking through the shops</p>}
              {t.answer && (
                <div className="mt-4">
                  <p className="max-w-prose break-words text-lg leading-snug">{t.answer.reply}</p>
                  {t.answer.goods.length > 0 && (
                    <ul className="mt-4 grid gap-2.5 sm:grid-cols-2">
                      {t.answer.goods.map((g) => (
                        <li key={g.id}><a href={g.href} className="flex h-full items-center gap-3.5 rounded-md bg-sheet p-2.5 hover:outline-2 hover:outline-ink">
                          {g.image ? <img src={g.image} alt="" className="h-20 w-20 shrink-0 rounded-lg bg-white object-cover" /> : <span className="h-20 w-20 shrink-0 rounded-lg bg-cobalt" />}
                          <span className="min-w-0"><span className="line-clamp-2 break-words font-medium leading-snug">{g.name}</span><span className="block font-display font-semibold tabular-nums">{g.price}</span><span className="block truncate text-[15px] text-soft">{g.shop}{g.demo && ", demo shop"}{g.soldOut && ", sold out"}</span></span>
                        </a></li>
                      ))}
                    </ul>
                  )}
                </div>
              )}
            </li>
          ))}
        </ol>
      )}
      <form action="/find" onSubmit={submit} className="flex items-center gap-2 rounded-full bg-white p-1.5 focus-within:outline-3 focus-within:outline-offset-2 focus-within:outline-ink">
        <label htmlFor="ask" className="sr-only">What are you looking for?</label>
        <input id="ask" name="q" value={text} onChange={(e) => setText(e.target.value)} maxLength={300} autoComplete="off" placeholder={started ? "Say more" : "A gift under ₦30,000"} className="min-h-12 w-full min-w-0 flex-1 rounded-full px-4 text-lg text-ink placeholder:text-soft focus:outline-none md:px-5" />
        <button disabled={busy} className="btn-dark shrink-0">{busy ? "Looking" : "Ask EKI"}</button>
      </form>
      {chips.length > 0 && <ul className="mt-3.5 flex flex-wrap gap-2">{chips.map((c) => <li key={c}><button type="button" disabled={busy} onClick={() => void ask(c)} className="min-h-11 rounded-full border-2 border-ink px-4 py-1.5 text-left font-medium leading-tight hover:bg-ink hover:text-white">{c}</button></li>)}</ul>}
      <p className="mt-3.5 text-[15px] leading-snug">{started ? "Answers come from an AI and can be wrong. Check the product page before you order." : "An AI looks through every shop for you. Leave out private details."}</p>
    </div>
  );
}
