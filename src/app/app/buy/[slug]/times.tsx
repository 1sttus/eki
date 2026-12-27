"use client";
import { useEffect, useState } from "react";
import { getTimes, type Times } from "@/modules/orders/buy-actions";
import { lasts } from "@/modules/orders/diary";
import { aheadText, type DoneAt } from "@/modules/orders/ways";

export type Chosen = { at: string } | { line: true } | null;
const chip = "relative grid min-h-12 cursor-pointer place-items-center rounded-[min(var(--card-r),0.8rem)] border border-(--line) px-3 text-center font-medium has-checked:border-(--ink) has-checked:bg-(--ink) has-checked:text-(--page) has-focus-visible:outline-3 has-focus-visible:outline-offset-2 has-focus-visible:outline-(--ink)";
const hidden = "absolute inset-0 cursor-pointer opacity-0";
const parts = [["Morning", 0, 12], ["Afternoon", 12, 17], ["Evening", 17, 24]] as const;

/** The same moment on the clock of whoever is looking. Empty when it reads the same as the shop's. */
const here = (at: string, shops?: string) => {
  const d = new Date(at), two = (n: number) => String(n).padStart(2, "0"), time = `${two(d.getHours())}:${two(d.getMinutes())}`;
  return time === shops ? "" : `${new Intl.DateTimeFormat("en-GB", { weekday: "long", day: "numeric", month: "long" }).format(d)}, ${time}`;
};

/** Joining today's line, or a day and then one of its free times. `turn` changes when the server has answered, so that a time someone else took goes. */
export function TimePicker({ storeId, asked, place, chosen, onChoose, turn, only, load = getTimes }: { /** Leaves out the line. */ only?: "times"; /** Where the times come from. The shop asks for its own. */ load?: typeof getTimes; storeId: string; asked: string; place: DoneAt; chosen: Chosen; onChoose: (c: Chosen) => void; turn?: unknown }) {
  const [got, setGot] = useState<{ of: string; times: Times } | null>(null);
  const [error, setError] = useState("");
  const [picked, setPicked] = useState("");
  const [more, setMore] = useState(false);
  const of = `${asked}${place}`;
  useEffect(() => {
    let gone = false;
    const look = () => load(storeId, JSON.parse(asked), place).then((next) => {
      if (gone) return;
      if ("error" in next) return setError(next.error);
      setError("");
      setGot({ of, times: next });
    }, () => !gone && setError("No connection. Check your internet, then refresh this page."));
    void look();
    const timer = setInterval(() => document.visibilityState === "visible" && void look(), 60_000);
    return () => { gone = true; clearInterval(timer); };
  }, [storeId, asked, place, of, turn, load]);
  const times = got?.of === of ? got.times : null;
  const at = chosen && "at" in chosen ? chosen.at : "", line = Boolean(chosen && "line" in chosen);
  // A choice that stopped being free is taken back.
  const gone = times && ((at && !times.days.some((d) => d.times.some((t) => t.at === at))) || (line && !times.line?.open));
  useEffect(() => { if (gone) onChoose(null); }, [gone, onChoose]);
  if (error) return <p role="alert" className="font-medium">{error}</p>;
  if (!times) return <p role="status" className="text-(--muted)">Looking for free times</p>;
  const free = times.days.filter((d) => d.times.length);
  const day = free.find((d) => d.day === picked) ?? free.find((d) => d.times.some((t) => t.at === at)) ?? free[0];
  return (
    <div>
      {times.line && !only && (
        <label className={`flex gap-3 rounded-[min(var(--card-r),0.8rem)] border border-(--line) p-4 has-checked:border-(--ink) has-checked:shadow-[inset_0_0_0_1px_var(--ink)] ${times.line.open ? "cursor-pointer" : "opacity-70"}`}>
          <input type="radio" name="when" checked={line} disabled={!times.line.open} onChange={() => onChoose({ line: true })} className="mt-1 h-5 w-5 shrink-0 accent-(--ink)" />
          <span><span className="block font-medium">{times.line.open ? times.line.ahead ? `Join the line now, ${times.line.about}` : "Come now, nobody is waiting" : "Join the line"}</span><span className="block text-[15px] leading-snug text-(--muted)">{times.line.open ? `${times.line.ahead ? `${aheadText(times.line.ahead)}. ` : ""}Wait wherever you like. Your order page shows when to come.` : times.line.why}</span></span>
        </label>
      )}
      {free.length ? (
        <>
          {times.line && !only && <p className="mb-2 mt-5 font-medium">Or book a time</p>}
          <div role="radiogroup" aria-label="Day" className="-mx-4 flex gap-2 overflow-x-auto px-4 pb-1 [scrollbar-width:none] md:mx-0 md:flex-wrap md:px-0">
            {(more ? free : free.slice(0, 7)).map((d) => <label key={d.day} className={`${chip} shrink-0`}><input type="radio" name="on" checked={d === day} onChange={() => { setPicked(d.day); if (at) onChoose(null); }} className={hidden} /><span className="whitespace-nowrap">{d.name}</span></label>)}
            {!more && free.length > 7 && <button type="button" onClick={() => setMore(true)} className="min-h-12 shrink-0 px-3 font-medium underline underline-offset-4">Later days</button>}
          </div>
          {day && parts.map(([name, from, to]) => {
            const some = day.times.filter((t) => { const h = Number(t.time.slice(0, 2)); return h >= from && h < to; });
            return some.length > 0 && (
              <fieldset key={name} className="mt-4"><legend className="mb-2 text-[15px] text-(--muted)">{name}</legend>
                <div className="grid grid-cols-[repeat(auto-fill,minmax(5.25rem,1fr))] gap-2">{some.map((t) => <label key={t.at} className={`${chip} tabular-nums`}><input type="radio" name="when" checked={t.at === at} onChange={() => onChoose({ at: t.at })} className={hidden} /><span>{t.time}</span></label>)}</div>
              </fieldset>
            );
          })}
          {at && here(at, day?.times.find((t) => t.at === at)?.time) && <p role="status" className="mt-3 font-medium">{here(at)} where you are now.</p>}
          <p className="mt-3 text-[15px] text-(--muted)">Takes about {lasts(times.minutes)}. Times are on the shop's clock.</p>
        </>
      ) : <p className="mt-4">No free times in the days ahead. Message the shop.</p>}
    </div>
  );
}
