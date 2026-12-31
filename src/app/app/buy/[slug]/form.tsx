"use client";
import { useAuth } from "@clerk/nextjs";
import { useEffect, useRef, useState, type FormEvent, type ReactNode } from "react";
import { formatMoney } from "@/lib/money";
import { useReady } from "@/lib/use-bags";
import { getQuote, sendOrder, type Placed } from "@/modules/orders/buy-actions";
import type { checkoutOptions } from "@/modules/orders/checkout";
import { hasWay, isJob, isTimed, styleOf, waysFor } from "@/modules/orders/ways";
import { useBag } from "@/modules/storefront/bag";
import { TimePicker, type Chosen } from "./times";

type Options = Awaited<ReturnType<typeof checkoutOptions>>;
const methods = {
  paystack: ["Pay online now", "Card, bank transfer or USSD, through Paystack."],
  transfer: ["Bank transfer", "You get the shop's account number next. We hold your goods for 24 hours."],
  delivery: ["Pay when you get it", "Pay the shop when your order reaches you."],
} as const;
export const wait = "We are still working out your total. Try again in a moment.";
export const box = "block min-h-12 w-full rounded-[min(var(--card-r),0.8rem)] border border-(--line) bg-transparent px-3.5 py-2.5 text-(--ink) aria-invalid:border-2 aria-invalid:border-(--ink)";

function Input({ label, name, error, hint, area, ...rest }: { label: string; name: string; error?: string; hint?: string; area?: boolean } & React.InputHTMLAttributes<HTMLInputElement>) {
  const shared = { id: name, name, className: box, "aria-invalid": Boolean(error), "aria-describedby": error ? `${name}-error` : hint ? `${name}-hint` : undefined };
  return (
    <div>
      <label htmlFor={name} className="mb-1.5 block font-medium">{label}</label>
      {area ? <textarea {...shared} rows={2} maxLength={rest.maxLength} autoComplete={rest.autoComplete} defaultValue={rest.defaultValue} /> : <input {...shared} {...rest} />}
      {error ? <p id={`${name}-error`} className="mt-1.5 text-[15px] font-semibold">{error}</p> : hint && <p id={`${name}-hint`} className="mt-1.5 text-[15px] text-(--muted)">{hint}</p>}
    </div>
  );
}
export const Pick = ({ name, value, checked, onChange, title, aside, children }: { name: string; value: string; checked: boolean; onChange: () => void; title: string; aside?: string; children?: ReactNode }) => (
  <label className="flex cursor-pointer gap-3 rounded-[min(var(--card-r),0.8rem)] border border-(--line) p-4 has-checked:border-(--ink) has-checked:shadow-[inset_0_0_0_1px_var(--ink)]">
    <input type="radio" name={name} value={value} checked={checked} onChange={onChange} className="mt-1 h-5 w-5 shrink-0 accent-(--ink)" />
    <span className="min-w-0 flex-1"><span className="flex justify-between gap-3 font-medium"><span>{title}</span>{aside && <span className="tabular-nums">{aside}</span>}</span>{children && <span className="block text-[15px] leading-snug text-(--muted)">{children}</span>}</span>
  </label>
);

export function CheckoutForm({ storeId, shopName, shopHref, buyer, money, options, place: shopPlace, days, returns, questions, policies }: { policies: string; /** What the seller of a package asks before starting. */ questions: Record<string, string[]>; place: string; days: [string, string]; storeId: string; shopName: string; shopHref: string; buyer: { name: string; email: string; phone: string }; money: { currency: string; decimals: number; locale: string }; options: Options; returns: string }) {
  const { lines, ready, open } = useBag();
  const { getToken } = useAuth();
  const loaded = useReady();
  const [picked, setPlace] = useState("");
  const ways = waysFor(lines.map((l) => l.item.serviceAt), { pickup: options.pickup, rider: options.rider, areas: options.areas.length > 0 });
  const offered = [...(["pickup", "rider", "shop", "customer", "online"] as const).filter((w) => ways[w]), ...(ways.areas ? options.areas.map((a) => a.id) : [])];
  // Changing the cart can take a way of getting it off the list.
  const place = offered.includes(picked) ? picked : offered.length === 1 ? offered[0]! : "";
  const [method, setMethod] = useState<Options["methods"][number]>(options.methods[0]!);
  const [code, setCode] = useState("");
  const [typed, setTyped] = useState("");
  const [answer, setAnswer] = useState<Awaited<ReturnType<typeof getQuote>>>({});
  const [codeError, setCodeError] = useState("");
  const [state, setState] = useState<Placed>({});
  const [fixed, setFixed] = useState<string[]>([]);
  const [busy, setBusy] = useState(false);
  const attempt = useRef("");
  const alert = useRef<HTMLDivElement>(null);
  const show = (minor: number) => formatMoney(minor, money.currency, money.decimals, money.locale);
  const wanted = lines.map((l) => ({ product: l.item.product, variant: l.item.variant, quantity: l.quantity }));
  const asked = JSON.stringify(wanted);
  const fetched = place === "pickup" || place === "rider";
  const area = options.areas.some((a) => a.id === place) ? place : null;
  const visit = Boolean(area) || place === "customer";
  const { style, problem } = styleOf(lines.map((l) => ({ style: l.item.style, serviceAt: l.item.serviceAt, quantity: l.quantity })));
  const timed = isTimed(style), job = isJob(style), home = place === "customer";
  const asks = job && lines.length === 1 ? questions[lines[0]!.item.product] ?? [] : [];
  const [chosen, setChosen] = useState<Chosen>(null);
  const fee = options.visitFeeMinor;

  // The server works out the total each time something changes. What this page shows is only a copy of it.
  useEffect(() => {
    if (!ready || asked === "[]") return;
    let current = true;
    const get = async () => {
      let next = await getQuote(storeId, JSON.parse(asked), area, code, home);
      if (next.error && code) {
        const without = await getQuote(storeId, JSON.parse(asked), area, "", home);
        if (without.quote && current) { setCodeError(next.error); setCode(""); }
        next = without;
      }
      if (!current) return;
      setAnswer(next);
      setState((s) => (s.quote || s.error === wait ? {} : s));
    };
    get().catch(() => current && setAnswer({ error: "No connection. Check your internet, then refresh this page." }));
    return () => { current = false; };
  }, [ready, asked, area, code, storeId, home]);
  useEffect(() => { if (state.error || state.fields) (document.querySelector<HTMLElement>("[aria-invalid=true]") ?? alert.current)?.focus(); }, [state]);

  const quote = state.quote ?? answer.quote;
  if (!ready) return <main className="mx-auto w-full max-w-5xl px-4 py-10 md:px-6"><h1 className="text-4xl">Check out</h1></main>;
  if (!lines.length)
    return <main className="mx-auto w-full max-w-5xl px-4 py-10 md:px-6"><h1 className="text-4xl">Your cart is empty</h1><a href={shopHref} className="shop-btn mt-6">See what is in the shop</a></main>;

  const submit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (busy) return;
    setFixed([]);
    if (!place) return setState({ fields: { place: ways.booking ? "Choose where you would like it done." : "Choose how you want to get your order." } });
    if (timed && !chosen) return setState({ fields: { startsAt: style === "visit" ? "Choose a time, or join the line." : "Choose a time." } });
    if (ways.dated && !style && !new FormData(event.currentTarget).get("day")) return setState({ fields: { day: "Choose the day you would like." } });
    const blank = asks.flatMap((_, i) => (String(new FormData(event.currentTarget).get(`answer-${i}`) ?? "").trim() ? [] : [[`answer-${i}`, "Answer this, so the work can start."]]));
    if (blank.length) return setState({ fields: Object.fromEntries(blank) });
    if (!quote) return answer.error ? alert.current?.focus() : setState({ error: wait });
    const form = new FormData(event.currentTarget);
    const read = (name: string) => String(form.get(name) ?? "");
    setBusy(true);
    attempt.current ||= crypto.randomUUID();
    try {
      // A sign-in lasts a minute and is renewed while the page is awake. A phone that has slept needs a new one first.
      await Promise.race([getToken().catch(() => null), new Promise((r) => setTimeout(r, 5_000))]);
      const result = await sendOrder(storeId, {
        attempt: attempt.current, lines: wanted, method, place, code, expectedMinor: quote.totalMinor,
        name: read("name"), phone: read("phone"), email: read("email"), address: read("address"), note: read("note"), day: read("day"), time: read("time"), startsAt: chosen && "at" in chosen ? chosen.at : null, joinLine: Boolean(chosen && "line" in chosen), coming: read("coming"), answers: asks.map((_, i) => read(`answer-${i}`)),
      });
      if (result.go) return window.location.assign(result.go);
      if (result.again) attempt.current = "";
      if (result.taken) setChosen(null);
      setState(result);
    } catch {
      // The order may have gone through. The same attempt is sent again, so it can never be placed twice.
      setState({ error: "No connection. Check your internet, then try again. You will not be charged twice." });
    }
    setBusy(false);
  };
  // A message goes as soon as its box is changed.
  const e = Object.fromEntries(Object.entries(state.fields ?? {}).filter(([name]) => !fixed.includes(name)));
  const label = busy ? "One moment" : method === "paystack" && quote?.totalMinor !== 0 ? `Pay ${quote ? show(quote.totalMinor) : ""}` : job ? (style === "shoot" ? "Book the session" : "Send order") : chosen && "line" in chosen ? "Join the line" : timed && (place === "shop" || place === "online") && options.instant ? "Book this time" : ways.booking ? "Send booking" : "Place order";
  const heading = "mb-4 text-2xl";
  return (
    <main className="mx-auto w-full max-w-5xl px-4 pb-20 pt-4 md:px-6">
      <h1 className="text-[clamp(2rem,6vw,3rem)]">Check out</h1>
      <form onSubmit={submit} onInput={(x) => { const { name } = x.target as HTMLInputElement; if (state.fields?.[name]) setFixed((f) => [...f, name]); }} noValidate className="mt-6 grid gap-10 md:grid-cols-[1.4fr_1fr] md:gap-14">
        <div className="min-w-0 space-y-10">
          {(state.error || answer.error) && <div ref={alert} tabIndex={-1} role="alert" className="rounded-[min(var(--card-r),0.8rem)] bg-(--shop) px-4 py-3 font-semibold text-(--shop-on)">{state.error ?? answer.error}</div>}
          {problem ? <p role="alert" className="text-lg">{problem}</p> : !hasWay(ways) ? <p role="alert" className="text-lg">These cannot be ordered together, because the shop does them in different places. Take one out and order it on its own.</p> : <section>
            <h2 className={heading}>{ways.booking ? "Where should it be done?" : "How do you want to get it?"}</h2>
            <div role="radiogroup" aria-label={ways.booking ? "Where should it be done?" : "How do you want to get it?"} className="space-y-2.5">
              {ways.shop && <Pick name="place" value="shop" checked={place === "shop"} onChange={() => setPlace("shop")} title={`At ${shopName}`}>{shopPlace || "The shop tells you where."}</Pick>}
              {ways.customer && <Pick name="place" value="customer" checked={place === "customer"} onChange={() => setPlace("customer")} title="Come to me" aside={fee === null ? undefined : fee ? show(fee) : "Free"}>{[options.visitPlaces && `They come to ${options.visitPlaces}.`, fee === null && "If travel costs extra, the shop agrees it with you first."].filter(Boolean).join(" ")}</Pick>}
              {ways.online && <Pick name="place" value="online" checked={place === "online"} onChange={() => setPlace("online")} title="Online">{timed ? `${shopName} meets you on a call. The link comes on your order page.` : `${shopName} talks to you by phone or message, and sends you the work.`}</Pick>}
              {ways.pickup && <Pick name="place" value="pickup" checked={place === "pickup"} onChange={() => setPlace("pickup")} title="Collect it yourself" aside="Free">{options.pickupNote}</Pick>}
              {ways.rider && <Pick name="place" value="rider" checked={place === "rider"} onChange={() => setPlace("rider")} title="Send my own rider" aside="You pay the rider">You book the rider. {shopName} tells you when to send them.</Pick>}
              {ways.areas && options.areas.map((a) => <Pick key={a.id} name="place" value={a.id} checked={place === a.id} onChange={() => setPlace(a.id)} title={`Deliver to ${a.name}`} aside={a.feeMinor ? show(a.feeMinor) : "Free"}>{["The shop books the rider.", a.note].filter(Boolean).join(" ")}</Pick>)}
            </div>
            {e.place && !place && <p role="alert" className="mt-2 font-semibold">{e.place}</p>}
            {visit && <div className="mt-5"><Input label={area ? "Delivery address" : "Your address"} name="address" area error={e.address} maxLength={300} autoComplete="street-address" hint={area ? "Street, area and a landmark help the rider." : "Street, area and a landmark help them find you."} /></div>}
          </section>}
          {timed && !problem && hasWay(ways) && (
            <section>
              <h2 className={heading}>{style === "visit" && place === "shop" ? "Now, or at a set time?" : "When?"}</h2>
              {place ? <TimePicker storeId={storeId} asked={asked} place={place === "customer" || place === "online" ? place : "shop"} chosen={chosen} onChoose={(c) => { setChosen(c); setFixed((f) => [...f, "startsAt"]); }} turn={state} /> : <p className="text-(--muted)">Choose where first, and the free times show here.</p>}
              {e.startsAt && <p role="alert" tabIndex={-1} aria-invalid="true" className="mt-3 font-semibold">{e.startsAt}</p>}
              {chosen && place === "shop" && style === "visit" && (
                <div className="mt-5 max-w-sm"><label htmlFor="coming" className="mb-1.5 block font-medium">How long does it take you to get there?</label>
                  <select id="coming" name="coming" className={box} defaultValue=""><option value="">I am not sure</option>{[["0", "I am already there"], ["10", "About 10 minutes"], ["20", "About 20 minutes"], ["30", "About 30 minutes"], ["45", "About 45 minutes"], ["60", "About an hour"], ["90", "About an hour and a half"]].map(([v, t]) => <option key={v} value={v}>{t}</option>)}</select>
                  <p className="mt-1.5 text-[15px] text-(--muted)">Your order page then tells you when to leave.</p></div>
              )}
              {home && <p className="mt-3 text-[15px] text-(--muted)">{shopName} has to agree a home visit before it is booked.</p>}
            </section>
          )}
          {asks.length > 0 && !problem && (
            <section className="space-y-5">
              <h2 className={heading}>What {shopName} needs to know</h2>
              {asks.map((q, i) => <Input key={q} label={q} name={`answer-${i}`} area maxLength={1000} error={e[`answer-${i}`] ?? e.answers} />)}
              <p className="text-[15px] text-(--muted)">You can send pictures and files from your order page, as soon as this is sent.</p>
            </section>
          )}
          {ways.service && !style && (
            <section>
              <h2 className={heading}>{ways.dated ? "When would you like it?" : "When do you need it?"}</h2>
              <div className="grid gap-5 sm:grid-cols-2">
                <Input label={ways.dated ? "Day" : "Day (optional)"} name="day" type="date" min={days[0]} max={days[1]} error={e.day} />
                {ways.dated && <Input label="Time (optional)" name="time" type="time" error={e.time} />}
              </div>
              <p className="mt-2 text-[15px] text-(--muted)">{ways.dated ? `${shopName} agrees the day with you, or suggests another.` : `${shopName} tells you if it can be ready by then.`}</p>
            </section>
          )}
          <section className="space-y-5">
            <h2 className={heading}>Your details</h2>
            <Input label="Your name" name="name" error={e.name} maxLength={80} autoComplete="name" defaultValue={buyer.name} />
            <Input label="Phone number" name="phone" type="tel" error={e.phone} maxLength={20} autoComplete="tel" defaultValue={buyer.phone} hint={`${shopName} uses this to reach you about your order.`} />
            <Input label={method === "paystack" ? "Email" : "Email (optional)"} name="email" type="email" error={e.email} maxLength={200} autoComplete="email" defaultValue={buyer.email} />
            <Input label="Note for the shop (optional)" name="note" area error={e.note} maxLength={500} />
          </section>
          {quote?.totalMinor !== 0 && (
            <section>
              <h2 className={heading}>How do you want to pay?</h2>
              <div role="radiogroup" aria-label="How do you want to pay?" className="space-y-2.5">
                {options.methods.map((m) => <Pick key={m} name="method" value={m} checked={method === m} onChange={() => setMethod(m)} title={m === "delivery" && ways.booking ? "Pay when it is done" : m === "delivery" && fetched ? "Pay when it is collected" : methods[m as keyof typeof methods][0]}>{ways.booking && m !== "paystack" ? (m === "delivery" ? job ? "You see the work first, marked across. The full files open once you have paid the shop." : "Pay the shop once the work is done." : timed ? "You get the shop's account number next. Your time is held while you pay." : "You get the shop's account number next. It is held for 24 hours.") : m === "delivery" && fetched ? "Pay the shop when your order is collected." : methods[m as keyof typeof methods][1]}</Pick>)}
              </div>
            </section>
          )}
        </div>
        <section className="self-start rounded-(--card-r) bg-(--tile) p-5 md:sticky md:top-6 md:p-6">
          <div className="flex items-baseline justify-between"><h2 className="text-2xl">{ways.booking && !job ? "Your booking" : "Your order"}</h2>{!job && <button type="button" onClick={open} className="min-h-11 font-medium underline underline-offset-4">Change</button>}</div>
          <ul className="mt-2 divide-y divide-(--line)">
            {lines.map(({ item, quantity }) => (
              <li key={item.id} className="flex justify-between gap-4 py-3"><span className="min-w-0 break-words">{quantity} x {item.name}{item.choices && <span className="block text-[15px] text-(--muted)">{item.choices}</span>}</span><span className="tabular-nums">{show(item.priceMinor * quantity)}</span></li>
            ))}
          </ul>
          <div className="border-t border-(--line) py-4">
            <label htmlFor="code" className="mb-1.5 block text-[15px] font-medium">Discount code</label>
            <div className="flex gap-2">
              <input id="code" value={typed} onChange={(x) => setTyped(x.target.value.toUpperCase())} onKeyDown={(x) => { if (x.key === "Enter") { x.preventDefault(); setCodeError(""); setCode(typed.trim()); } }} maxLength={20} autoComplete="off" aria-describedby="code-state" className={`${box} min-w-0 flex-1`} />
              <button type="button" onClick={() => { setCodeError(""); setCode(typed.trim()); setState({}); }} className="shop-btn-quiet !px-5">Use</button>
            </div>
            <p id="code-state" role="status" className="text-[15px] font-medium">{codeError || (quote?.discountCode ? `${quote.discountCode} is applied.` : "")}</p>
          </div>
          {quote && (
            <dl className="space-y-1.5 border-t border-(--line) pt-4 tabular-nums [&>div]:flex [&>div]:justify-between" aria-live="polite">
              <div><dt>{ways.booking ? "Services" : "Goods"}</dt><dd>{show(quote.subtotalMinor)}</dd></div>
              {quote.discountMinor > 0 && <div><dt>Discount</dt><dd>-{show(quote.discountMinor)}</dd></div>}
              {home && quote.deliveryMinor > 0 && <div><dt>Coming to you</dt><dd>{show(quote.deliveryMinor)}</dd></div>}
              {!ways.booking && <div><dt>Delivery</dt><dd>{!place ? "Choose above" : place === "rider" ? "Your own rider" : quote.deliveryMinor ? show(quote.deliveryMinor) : "Free"}</dd></div>}
              <div className="pt-2 font-display text-xl font-semibold"><dt>Total</dt><dd>{show(quote.totalMinor)}</dd></div>
            </dl>
          )}
          <button className="shop-btn mt-5 w-full" disabled={busy || !loaded || Boolean(problem) || !hasWay(ways)}>{label}</button>
          <p className="mt-3 text-[15px] leading-snug text-(--muted)">{ways.booking ? "Look at the finished work before you pay what is left." : method === "delivery" ? "Inspect the goods before you pay. The shop hands them over once you have paid." : "Check the pictures and details before you pay, and inspect the goods as soon as you get them."} <a href={policies} target="_blank" className="whitespace-nowrap underline underline-offset-4">èki policies</a></p>
          {returns && <details className="mt-4 text-[15px]"><summary className="cursor-pointer font-medium">Returns</summary><p className="mt-1 whitespace-pre-line text-(--muted)">{returns}</p></details>}
        </section>
      </form>
    </main>
  );
}
