import Link from "next/link";
import type { ReactNode } from "react";
import { Choose, Form, Input } from "@/components/form";
import { Submit } from "@/components/submit";
import { asStore } from "@/db/client";
import { shopUrl } from "@/lib/shop-url";
import { readBoard, walkInServices, type Booked } from "@/modules/orders/board";
import { about, clock, dayOf, lasts } from "@/modules/orders/diary";
import { ANSWER_DAYS, paymentName, statusName } from "@/modules/orders/workflow";
import { bookedText, doneAtName } from "@/modules/orders/ways";
import { tidyShop } from "@/modules/payments/service";
import { chatLink } from "@/modules/storefront/parts";
import { moveOrder } from "@/modules/stores/business-actions";
import { can } from "@/modules/stores/permissions";
import { addWalkIn, notHere, setLine } from "@/modules/stores/service-actions";
import { readStore, requireStore } from "@/modules/stores/service";
import { Manage } from "../manage";
import { Refresh } from "./refresh";

export const metadata = { title: "Bookings" };
const Part = ({ title, n, children, aside }: { title: string; n?: number; children: ReactNode; aside?: ReactNode }) => <section><div className="mb-3 flex flex-wrap items-center justify-between gap-3"><h2 className="text-2xl">{title}{n ? <span className="ml-2 font-normal text-soft tabular-nums">{n}</span> : null}</h2>{aside}</div>{children}</section>;

/** The day's work on one page: who is in the chair, who is next and when, and which jobs are due. */
export default async function Page({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const { role } = await requireStore(id, "store.view");
  await tidyShop(id);
  const { current: { store, country, slug }, board, services } = await asStore(id, async (tx) => ({ current: await readStore(tx), board: await readBoard(tx, id), services: await walkInServices(tx) }));
  const edit = can(role, "orders.edit"), contacts = can(role, "orders.contacts");
  const { now, rules, turns } = board;
  const base = `/stores/${id}`;
  const at = (d: Date) => clock(d, country.timezone);
  const name = (o: Booked) => (contacts ? o.name : `Customer ${o.number}`);
  const day = (d: Date) => new Intl.DateTimeFormat(country.locale, { weekday: "long", day: "numeric", month: "long", timeZone: country.timezone }).format(d);
  const waiting = turns.filter((t) => !t.serving), serving = turns.filter((t) => t.serving);
  const minutes = (d: Date) => Math.max(0, Math.round((+d - +now) / 60_000));
  const free = Math.max(0, rules.chairs - serving.length);
  const line = services.length > 0 && rules.walkIns;
  const call = (o: Booked, words: string) => {
    const chat = contacts && o.phone ? chatLink(o.phone, country.dialCode) : null;
    return chat && <a className="link py-2" target="_blank" rel="noreferrer" href={`${chat}?text=${encodeURIComponent(`Hello ${o.name.split(" ")[0]}, this is ${store.name}. ${words}${slug ? ` ${shopUrl(slug, `/order/${o.key}`)}` : ""}`)}`}>Message them</a>;
  };
  const step = (o: Booked, button: string, look: string) => edit && <Form action={moveOrder.bind(null, id, o.id, o.status)} button={button} busy="Saving" look={`${look} w-full sm:w-auto`} className="" />;
  const row = "flex flex-wrap items-center gap-x-5 gap-y-3 py-4";
  const Who = ({ o, extra }: { o: Booked; extra?: ReactNode }) => <div className="min-w-0 flex-1 basis-56"><Link href={`${base}/orders/${o.id}`} className="font-display text-lg font-semibold underline-offset-4 hover:underline">{name(o)}</Link><p className="text-[15px] text-soft">{o.what}{o.doneAt === "customer" && ". You go to them"}{o.payment === "paid" && ". Paid"}</p>{extra}</div>;
  const nothing = !turns.length && !board.asking.length && !board.later.length && !board.jobs.length && !board.delivered.length && !board.missed.length;
  return (
    <Manage id={id} title="Bookings" active="Bookings" aside={can(role, "store.edit") && <Link className="btn-quiet" href={`${base}/settings#bookings`}>Hours and times</Link>}>
      <Refresh seconds={30} />
      <div className="max-w-4xl space-y-10">
        {(services.length > 0 || turns.length > 0) && (
          <Part title="Today" aside={edit && line && <form action={setLine.bind(null, id, board.shut)}><Submit className="btn-quiet" busy="Saving">{board.shut ? "Open the line again" : "Close the line for today"}</Submit></form>}>
            <dl className="grid grid-cols-3 gap-px bg-line outline outline-line">
              {[["Being served", serving.length], ["Waiting", waiting.length], ["Wait if someone came now", line && !board.shut && board.open ? (free > 0 && !waiting.length ? "None" : waiting.length || serving.length ? about(minutes(turns.reduce((last, t) => (+t.ends > +last ? t.ends : last), now)) / rules.chairs) : "None") : board.shut ? "Line closed" : "Closed"]].map(([text, n]) => <div key={text} className="flex flex-col-reverse justify-end bg-white p-4"><dt className="text-[15px] leading-snug text-soft">{text}</dt><dd className={`font-display font-semibold ${typeof n === "number" ? "text-3xl" : "text-lg sm:text-2xl"}`}>{n}</dd></div>)}
            </dl>
            {serving.length > 0 && <ul className="mt-5 space-y-3">{serving.map(({ order: o, begins, ends }) => <li key={o.id} className="flex flex-wrap items-center gap-x-5 gap-y-3 bg-mint p-4"><Who o={o} extra={<p className="mt-0.5 text-[15px]">Since {at(begins)}. Should finish around {at(ends)}.</p>} />{o.payment !== "paid" && o.method === "transfer" ? <Link className="btn" href={`${base}/orders/${o.id}`}>Check the payment</Link> : step(o, o.style === "shoot" ? "The session is done" : o.payment === "paid" ? "Done" : "Done and paid", "btn")}</li>)}</ul>}
            {waiting.length > 0 ? (
              <ol className="mt-3 divide-y divide-line border-y border-line">
                {waiting.map(({ order: o, begins }, i) => (
                  <li key={o.id} className={row}>
                    <span className="w-16 shrink-0 text-center"><span className="block font-display text-2xl font-semibold tabular-nums">{at(begins)}</span><span className="block text-[13px] text-soft">{i === 0 ? "Next" : `${i + 1} in line`}</span></span>
                    <Who o={o} extra={<p className="mt-0.5 text-[15px]"><span className={`font-medium ${o.arrivedAt ? "text-leaf" : ""}`}>{o.arrivedAt ? "Here now" : o.startsAt ? `Booked for ${at(o.startsAt)}` : "On their way"}</span>{!o.arrivedAt && o.comingMinutes ? `. ${lasts(o.comingMinutes)} away` : ""}{o.startsAt && +begins > +o.startsAt + 300_000 ? ". Running late" : ""}</p>} />
                    <div className="flex w-full flex-wrap items-center gap-x-4 gap-y-2 sm:w-auto">
                      {free > 0 && i < free || i === 0 ? step(o, o.style === "shoot" ? "The session is done" : "Start now", i === 0 ? "btn" : "btn-quiet") : null}
                      {!o.arrivedAt && call(o, i === 0 ? "It is almost your turn. Please come now." : `Your turn is around ${at(begins)}.`)}
                      {edit && !o.arrivedAt && o.payment === "unpaid" && <form action={notHere.bind(null, id, o.id)}><Submit className="link py-2" busy="Saving">Did not come</Submit></form>}
                    </div>
                  </li>
                ))}
              </ol>
            ) : <p className="mt-4 text-soft">Nobody is waiting.</p>}
            {edit && line && (
              <details className="mt-5 border-2 border-line p-5" open={!turns.length && !nothing ? undefined : undefined}>
                <summary className="link cursor-pointer">Add someone who walked in</summary>
                <div className="mt-4"><Form action={addWalkIn.bind(null, id)} button="Put them in the line" look="btn-quiet">
                  <div className="grid gap-5 sm:grid-cols-3"><Choose label="What for?" name="what" options={services.map((s) => [s.value, `${s.name} (${lasts(s.minutes)})`] as const)} /><Input label="Name" name="name" maxLength={80} autoComplete="off" /><Input label="Phone (optional)" name="phone" type="tel" maxLength={20} autoComplete="off" hint="So you can send them a link to follow the line." /></div>
                </Form></div>
              </details>
            )}
          </Part>
        )}
        {board.asking.length > 0 && (
          <Part title="Waiting for your answer" n={board.asking.length}>
            <ul className="divide-y divide-line border-y border-line">{board.asking.map((o) => <li key={o.id} className={row}><Who o={o} extra={<p className="mt-0.5 text-[15px] font-medium">{o.startsAt ? bookedText(o, country.locale) : o.days ? `${o.days} ${o.days === 1 ? "day" : "days"} to deliver once you start` : ""}{o.doneAt === "customer" && contacts && o.address ? `. ${o.address}` : o.doneAt && o.style !== "project" ? `. ${doneAtName[o.doneAt]}` : ""}</p>} /><Link className="btn-quiet" href={`${base}/orders/${o.id}`}>Look and answer</Link></li>)}</ul>
          </Part>
        )}
        {board.missed.length > 0 && (
          <Part title="What happened with these?" n={board.missed.length}>
            <ul className="divide-y divide-line border-y border-line">{board.missed.map((o) => <li key={o.id} className={row}><Who o={o} extra={<p className="mt-0.5 text-[15px]">{o.startsAt && `Booked for ${bookedText(o, country.locale)}`}</p>} /><div className="flex flex-wrap items-center gap-4">{step(o, o.style === "shoot" ? "The session is done" : "They came, start now", "btn-quiet")}{edit && o.payment === "unpaid" && <form action={notHere.bind(null, id, o.id)}><Submit className="link py-2" busy="Saving">Did not come</Submit></form>}</div></li>)}</ul>
          </Part>
        )}
        {board.jobs.length > 0 && (
          <Part title="Work to deliver" n={board.jobs.length}>
            <ul className="divide-y divide-line border-y border-line">{board.jobs.map((o) => { const late = o.dueAt && +o.dueAt < +now; return <li key={o.id} className={row}><Who o={o} extra={<p className={`mt-0.5 text-[15px] font-medium ${late ? "text-red" : ""}`}>{o.revisionsUsed && !o.dueAt ? "They asked for a change" : o.dueAt ? `${late ? "Was due" : "Due"} ${day(o.dueAt)}` : ""}</p>} /><Link className="btn-quiet" href={`${base}/orders/${o.id}#work`}>Open the job</Link></li>; })}</ul>
          </Part>
        )}
        {board.delivered.length > 0 && (
          <Part title="With the customer" n={board.delivered.length}>
            <ul className="divide-y divide-line border-y border-line">{board.delivered.map((o) => <li key={o.id} className={row}><Who o={o} extra={<p className="mt-0.5 text-[15px]">{o.payment !== "paid" ? `${paymentName(o)}. The files stay locked until you confirm the payment.` : `Delivered ${o.deliveredAt ? day(o.deliveredAt) : ""}. You can close it ${ANSWER_DAYS} days after that.`}</p>} /><Link className="btn-quiet" href={`${base}/orders/${o.id}#work`}>{statusName(o)}</Link></li>)}</ul>
          </Part>
        )}
        {board.later.length > 0 && (
          <Part title="Coming up" n={board.later.length}>
            {[...Map.groupBy(board.later, (o) => dayOf(o.startsAt!, country.timezone))].map(([d, list]) => <div key={d} className="mt-4"><h3 className="mb-1 font-medium text-soft">{day(list[0]!.startsAt!)}</h3><ul className="divide-y divide-line border-y border-line">{list.map((o) => <li key={o.id} className={row}><span className="w-16 shrink-0 text-center font-display text-xl font-semibold tabular-nums">{at(o.startsAt!)}</span><Who o={o} /><span className="text-[15px] text-soft">{lasts(o.minutes!)}</span></li>)}</ul></div>)}
          </Part>
        )}
        {nothing && <p className="text-lg text-soft">{services.length ? "No bookings yet. New ones appear here by themselves." : "Bookings and jobs appear here as customers order them."}</p>}
      </div>
    </Manage>
  );
}
