import type { ReactNode } from "react";
import { notFound, redirect } from "next/navigation";
import { after } from "next/server";
import { marketUrl, shopBase, shopUrl } from "@/lib/shop-url";
import { about, clock, planLine, plus } from "@/modules/orders/diary";
import { changesLeft, isLocked } from "@/modules/orders/jobs";
import { Thread } from "@/modules/orders/thread";
import { expireOrder, mayAskRefund, mayCancel, mayMove, moneyIn, orderForCustomer, shopOfOrder } from "@/modules/orders/checkout";
import { tell } from "@/modules/orders/messages";
import { aheadText, bookedText, changesText, daysText, isJob, isTalk } from "@/modules/orders/ways";
import { ANSWER_DAYS, isOpen, methodFor, paymentName, statusName } from "@/modules/orders/workflow";
import { confirmPayment } from "@/modules/payments/service";
import { readStyle } from "@/modules/storefront/catalogue";
import { layoutOf } from "@/modules/storefront/designs";
import { DemoNote, Look } from "@/modules/storefront/storefront";
import { isActive, jobText, vehicles } from "@/modules/delivery/words";
import { AskForm, CancelButton, EmptyBag, PayButton, RefundForm, RiderForm, SentButton, StopAsking, Watch } from "./buttons";
import { Decide, HereButton, Keep, MoveForm, PickPicture, Say } from "./service";

export const metadata = { title: "Your order", robots: { index: false }, referrer: "no-referrer" as const };
const load = async (key: string) => {
  const storeId = /^[\w-]{32}$/.test(key) ? await shopOfOrder(key) : null;
  const found = storeId && (await orderForCustomer(storeId, key));
  return found ? { ...found, storeId } : null;
};

/** The customer's own page for one order. The long key in the address is what lets them in. */
export default async function Page({ params, searchParams }: { params: Promise<{ slug: string; key: string }>; searchParams: Promise<{ reference?: string }> }) {
  const { slug, key } = await params;
  const back = Boolean((await searchParams).reference);
  let found = await load(key);
  if (!found) notFound();
  // The shop has moved, or this is another shop's address.
  if (found.shop.slug !== slug) redirect(shopUrl(found.shop.slug, `/order/${key}`));
  // A sale made in person has nothing to follow, only its receipt. Someone who walked in follows the line.
  const waiting = found.order.style === "visit" && isOpen(found.order.status);
  if (found.order.source === "counter" && !waiting) redirect(shopUrl(found.shop.slug, `/order/${key}/receipt`));
  const base = await shopBase();
  const late = found.order.holdUntil && +found.order.holdUntil < Date.now();
  // Coming back from Paystack proves nothing. Ask Paystack.
  if (found.payment?.status === "started" && (back || late)) await confirmPayment(found.payment.reference);
  const { storeId } = found;
  if (late && (await expireOrder(storeId, key))) after(() => tell(storeId, key, "expired"));
  if (back || late) found = (await load(key))!;

  const { order: o, shop, lines, events, payment, refunds, requests, work, diary } = found;
  const trip = found.delivery?.job ?? null;
  const job = isJob(o.style), talk = isTalk(o), shoot = o.style === "shoot";
  const now = new Date();
  const turn = diary && planLine(diary.entries, diary.rules.chairs, now);
  const me = turn?.find((p) => p.entry.mine);
  // Whoever is in the chair or is seen before this customer.
  const ahead = me && turn ? turn.indexOf(me) : 0;
  const wait = me ? Math.max(0, Math.round((+me.begins - +now) / 60_000)) : 0;
  const leave = me && o.comingMinutes ? plus(me.begins, -o.comingMinutes) : null;
  const today = o.startsAt ? +o.startsAt - +now < 12 * 3_600_000 : Boolean(o.lineAt);
  const at24 = (d: Date) => clock(d, shop.country.timezone);
  const short = (d: Date) => new Intl.DateTimeFormat(shop.country.locale, { weekday: "long", day: "numeric", month: "long", timeZone: shop.country.timezone }).format(d);
  const locked = job && isLocked(o), left = changesLeft(o);
  const picking = shoot && o.status === "preparing", chosen = work.flatMap((m) => m.files).filter((f) => f.picked).length;
  // Work that is seen before it is paid for has to say how to pay.
  const settle = job && o.status === "sent" && locked && o.method === "delivery";
  const request = requests[0];
  const money = (minor: number) => moneyIn(shop.country, minor, o.currency);
  const when = (date: Date) => new Intl.DateTimeFormat(shop.country.locale, { day: "numeric", month: "long", hour: "2-digit", minute: "2-digit", timeZone: shop.country.timezone }).format(date);
  const tel = shop.profile.phone.replace(/[^\d+]/g, "");
  const chat = tel && `https://wa.me/${tel.startsWith("+") ? tel.slice(1) : tel.startsWith("0") ? shop.country.dialCode.slice(1) + tel.slice(1) : tel}?text=${encodeURIComponent(`Hello ${shop.store.name}, about my order ${o.number}`)}`;
  const stopped = o.status === "cancelled" || o.status === "expired";
  const booked = bookedText(o, shop.country.locale);
  const steps = shoot ? (["new", "accepted", "preparing", "sent", "completed"] as const) : job ? (["new", "accepted", "sent", "completed"] as const) : o.style === "visit" ? (["new", "accepted", "preparing", "completed"] as const) : o.doneAt ? (["new", "accepted", "completed"] as const) : o.pickup ? (["new", "accepted", "preparing", "ready", "completed"] as const) : (["new", "accepted", "preparing", "ready", "sent", "completed"] as const);
  const at = steps.findIndex((s) => s === o.status);
  const names: Record<string, string> = { placed: "Order placed", paid: "Payment received", claimed: "You said the money is sent", unclaimed: "The shop has not found your payment yet", refunded: "Refund made", declined: "Order turned down", moved: "The time was changed", walked_in: "You joined the line", revision: "You asked for a change", refund_asked: "You asked for a refund", refund_declined: "The shop answered your refund request" };
  const [title, lead]: [string, ReactNode] =
    o.status === "waiting" ? (back ? ["Checking your payment", "This can take a minute. This page updates by itself."] : ["Finish paying", o.holdUntil && <>Your {o.doneAt ? "booking is" : "goods are"} held until {when(o.holdUntil)}.</>])
    : o.status === "expired" ? (o.payment === "paid" ? ["Your payment came late", `${o.startsAt ? "Your time had gone" : "The goods sold out"} before it arrived. ${shop.store.name} will refund you or agree something else with you.`] : ["This order ran out of time", `It was not paid in time, so ${o.startsAt ? "the time went to someone else" : o.doneAt ? "the shop did not start" : "the goods went back on sale"}. If money has left your account, message the shop with your order number.`])
    : o.status === "cancelled" ? [o.declined ? `${shop.store.name} could not take this order` : "This order is cancelled", o.cancelReason]
    : o.status === "completed" ? ["All done", `Thank you, ${o.name.split(" ")[0]}.`]
    : o.lineAt && o.status === "accepted" ? [ahead === 0 && wait < 3 ? "You are next" : `You are number ${ahead + 1} in line`, ahead === 0 && wait < 3 ? "Come in now." : `${aheadText(ahead)}. Your turn is in ${about(wait)}, around ${at24(me?.begins ?? now)}.`]
    : o.style === "visit" && o.status === "preparing" ? ["It is your turn", `${shop.store.name} is serving you now.`]
    : o.startsAt && o.status === "accepted" ? ["You are booked", booked]
    : o.startsAt && o.status === "new" ? [`Thank you, ${o.name.split(" ")[0]}`, `${shop.store.name} has to agree ${booked} with you. The time is kept for you until then.`]
    : job && o.status === "new" ? [`Thank you, ${o.name.split(" ")[0]}`, `${shop.store.name} has your order and will start soon.`]
    : job && o.status === "sent" ? ["Your work is ready", locked ? "Look at it below. The full files open once the shop has your payment." : `Look at it below, then accept it or ask for a change. After ${ANSWER_DAYS} days the shop can close the order.`]
    : job && (o.status === "accepted" || o.status === "preparing") ? [shoot ? "Your pictures are being finished" : "Your work is in progress", o.dueAt ? `Expected by ${short(o.dueAt)}.` : `${shop.store.name} is making your change.`]
    : [o.status === "new" ? `Thank you, ${o.name.split(" ")[0]}` : statusName(o), o.doneAt ? (o.status === "new" ? `${shop.store.name} has your booking and will agree the day with you.` : booked) : o.status === "new" ? `${shop.store.name} has your order.` : ""];
  return (
    <Look color={shop.profile.color} layout={layoutOf(shop.store.layout)} style={readStyle(shop.store.style)}>
      <EmptyBag storeId={found.storeId} />
      {shop.store.demo && <DemoNote>Do not send real money. Nothing will be delivered.</DemoNote>}
      <header className="mx-auto w-full max-w-3xl px-4 py-5 md:px-6"><a href={base || "/"} className="font-display text-2xl font-bold tracking-[-0.03em]">{shop.store.name}</a></header>
      <main className="mx-auto w-full max-w-3xl px-4 pb-20 pt-4 md:px-6">
        <p className="font-medium text-(--muted)">{o.doneAt && !job ? "Booking" : "Order"} {o.number}</p>
        <h1 className="mt-1 text-[clamp(2rem,7vw,3.5rem)]">{title}</h1>
        {lead && <p className="mt-3 text-lg">{lead}</p>}
        {o.status === "waiting" && back && <Watch />}
        {isOpen(o.status) && (o.style === "visit" && today ? <Keep seconds={30} /> : o.style ? <Keep seconds={120} /> : null)}
        {o.style === "visit" && o.status === "accepted" && o.doneAt === "shop" && today && (
          <section className="mt-6 rounded-(--card-r) bg-(--shop-tint) p-5 md:p-6">
            {me && <dl className="grid grid-cols-2 gap-5 sm:grid-cols-3">
              <div><dt className="text-[15px]">Your turn, about</dt><dd className="font-display text-4xl font-semibold tabular-nums">{at24(me.begins)}</dd></div>
              <div><dt className="text-[15px]">Ahead of you</dt><dd className="font-display text-4xl font-semibold tabular-nums">{ahead}</dd></div>
              {leave && !o.arrivedAt && <div className="max-sm:col-span-2"><dt className="text-[15px]">Leave by</dt><dd className="font-display text-4xl font-semibold tabular-nums">{+leave <= +now + 60_000 ? "Now" : at24(leave)}</dd></div>}
            </dl>}
            {me && o.startsAt && +me.begins > +o.startsAt + 5 * 60_000 && <p className="mt-4 font-medium">The shop is running about {Math.round((+me.begins - +o.startsAt) / 300_000) * 5} minutes late.</p>}
            <p className="mt-4 text-[15px]">This is an estimate and moves as people are served. This page keeps itself up to date.</p>
            <div className="mt-4">{o.arrivedAt ? <p className="font-semibold">{shop.store.name} knows you are here.</p> : <HereButton orderKey={key} />}</div>
          </section>
        )}
        {o.status === "waiting" && payment?.status === "started" && <PayButton orderKey={key} label={`Pay ${money(o.totalMinor)}`} quiet={back} />}
        {payment?.status === "review" && <p role="alert" className="mt-5 rounded-[min(var(--card-r),0.8rem)] bg-(--tile) p-4 font-semibold">Your payment does not match this order. {shop.store.name} is checking it.</p>}

        {request?.status === "open" && <p className="mt-5 rounded-[min(var(--card-r),0.8rem)] bg-(--tile) p-4 font-semibold">You asked for a refund on {when(request.askedAt)}. {shop.store.name} will answer you here.</p>}
        {request?.status === "declined" && <div className="mt-5 rounded-[min(var(--card-r),0.8rem)] bg-(--tile) p-4"><p className="font-semibold">{shop.store.name} has not agreed to your refund.</p>{request.answer && <p className="mt-1">{request.answer}</p>}</div>}

        {o.method === "transfer" && !stopped && o.payment !== "paid" && (
          <section className="mt-7 rounded-(--card-r) bg-(--tile) p-5 md:p-6">
            {o.payment === "claimed" ? <><h2 className="text-2xl">Thank you</h2><p className="mt-2">{shop.store.name} is checking for your transfer of {money(o.totalMinor)}.</p></> : (
              <>
                <h2 className="text-2xl">Send {money(o.totalMinor)}</h2>
                <dl className="mt-4 grid grid-cols-[auto_1fr] gap-x-6 gap-y-1.5"><dt className="text-(--muted)">Bank</dt><dd className="font-medium">{shop.settings.bankName}</dd><dt className="text-(--muted)">Account number</dt><dd className="select-all font-display text-xl font-semibold tabular-nums">{shop.settings.bankAccountNumber}</dd><dt className="text-(--muted)">Account name</dt><dd className="font-medium">{shop.settings.bankAccountName}</dd><dt className="text-(--muted)">Description</dt><dd className="font-medium">Order {o.number}</dd></dl>
                <SentButton orderKey={key} />
                {o.holdUntil && <p className="mt-3 text-[15px] text-(--muted)">Your {o.doneAt ? "booking is" : "goods are"} held until {when(o.holdUntil)}.</p>}
              </>
            )}
          </section>
        )}

        {!stopped && at >= 0 && (
          <ol className="mt-8 flex gap-1.5" aria-label="Progress">
            {steps.map((s, i) => <li key={s} aria-current={i === at ? "step" : undefined} className="min-w-0 flex-1"><span className={`block h-2 rounded-full ${i <= at ? "bg-(--shop-strong)" : "bg-(--line)"}`} /><span className={`mt-2 block text-[13px] leading-tight sm:text-[15px] ${i === at ? "font-semibold" : "text-(--muted) max-sm:sr-only"}`}>{statusName({ ...o, declined: false, status: s })}</span></li>)}
          </ol>
        )}

        {settle && (
          <section className="mt-7 rounded-(--card-r) bg-(--tile) p-5 md:p-6">
            <h2 className="text-2xl">Pay {money(o.totalMinor)} to open the files</h2>
            {shop.settings.payTransfer ? <dl className="mt-4 grid grid-cols-[auto_1fr] gap-x-6 gap-y-1.5"><dt className="text-(--muted)">Bank</dt><dd className="font-medium">{shop.settings.bankName}</dd><dt className="text-(--muted)">Account number</dt><dd className="select-all font-display text-xl font-semibold tabular-nums">{shop.settings.bankAccountNumber}</dd><dt className="text-(--muted)">Account name</dt><dd className="font-medium">{shop.settings.bankAccountName}</dd><dt className="text-(--muted)">Description</dt><dd className="font-medium">Order {o.number}</dd></dl> : <p className="mt-2">Ask {shop.store.name} how to pay.</p>}
            <p className="mt-3 text-[15px] text-(--muted)">They open here as soon as {shop.store.name} confirms your payment.</p>
          </section>
        )}
        {talk && o.status !== "waiting" && (work.length > 0 || !stopped) && (
          <section className="mt-10" id="work">
            <h2 className="text-2xl">{job ? "Your work" : "Messages and the link"}</h2>
            {picking && work.some((m) => m.files.length > 0) && <p className="mt-2 font-medium">Tap the heart on the pictures you want finished. {o.photos ? `${chosen} of ${o.photos} chosen.` : `${chosen} chosen.`}</p>}
            {!job && !stopped && !work.some((m) => m.sender === "shop" && m.link) && <p className="mt-2">{shop.store.name} sends the link for your call here.</p>}
            <div className="mt-5"><Thread messages={work} me="customer" names={{ customer: "You", shop: shop.store.name }} when={when} file={(id, small) => `${base}/order/${key}/file/${id}${small ? "?small" : ""}`} locked={locked} bubble="rounded-(--card-r) bg-(--tile)" own="rounded-(--card-r) bg-(--shop-tint)" muted="text-(--muted)"
              tools={(f, m) => m.sender === "shop" && (picking ? <PickPicture orderKey={key} file={f.id} picked={f.picked} name={f.name} /> : f.picked && <span className="absolute right-1.5 top-1.5 bg-(--shop-strong) px-2 py-1 text-[13px] font-semibold text-white">Chosen</span>)} /></div>
            {o.status === "sent" && <Decide orderKey={key} left={left === Infinity ? null : left} locked={locked} />}
            {o.status === "sent" && left === 0 && <p className="mt-3 text-(--muted)">You have used the changes in this package.</p>}
            {!stopped && <div className="mt-6 border-t border-(--line) pt-6"><Say orderKey={key} shop={shop.store.name} /></div>}
          </section>
        )}
        {o.brief.length > 0 && <section className="mt-10"><h2 className="text-2xl">What you told the shop</h2><dl className="mt-3 space-y-3">{o.brief.map((b) => <div key={b.q}><dt className="text-(--muted)">{b.q}</dt><dd className="whitespace-pre-line break-words font-medium">{b.a}</dd></div>)}</dl></section>}

        <section className="mt-10">
          <h2 className="text-2xl">{job ? "Your package" : o.doneAt ? "What you booked" : "What you ordered"}</h2>
          <ul className="mt-3 divide-y divide-(--line) border-y border-(--line)">
            {lines.map((l) => <li key={l.id} className="flex justify-between gap-4 py-3"><span className="min-w-0 break-words">{l.quantity} x {l.name}{l.choices && <span className="block text-[15px] text-(--muted)">{l.choices}</span>}{l.includes.length > 0 && <span className="block text-[15px] text-(--muted)">{l.includes.join(", ")}</span>}</span><span className="tabular-nums">{money(l.priceMinor * l.quantity)}</span></li>)}
          </ul>
          {job && <p className="mt-3">{[o.days && `${daysText(o.days)} to deliver`, o.photos && `${o.photos} finished pictures`, changesText(o.revisions) + (o.revisionsUsed ? `, ${o.revisionsUsed} used` : "")].filter(Boolean).join(". ")}.</p>}
          <dl className="mt-4 space-y-1.5 tabular-nums [&>div]:flex [&>div]:justify-between">
            {o.discountMinor > 0 && <div><dt>Discount ({o.discountCode})</dt><dd>-{money(o.discountMinor)}</dd></div>}
            {o.doneAt && o.deliveryMinor > 0 && <div><dt>Coming to you</dt><dd>{money(o.deliveryMinor)}</dd></div>}
            {!o.doneAt && <div><dt>{o.riderBy === "customer" ? "Your own rider" : o.pickup ? "Collecting it yourself" : `Delivery to ${o.area}`}</dt><dd>{o.riderBy === "customer" ? "You pay them" : o.deliveryMinor ? money(o.deliveryMinor) : "Free"}</dd></div>}
            <div className="font-display text-xl font-semibold"><dt>Total</dt><dd>{money(o.totalMinor)}</dd></div>
            <div className="text-(--muted)"><dt>{methodFor(o)}</dt><dd>{paymentName(o)}</dd></div>
            {refunds.filter((r) => r.status !== "failed").map((r, i) => <div key={i}><dt>{r.status === "done" ? "Refunded" : "Refund on its way"}</dt><dd>{money(r.amountMinor)}</dd></div>)}
          </dl>
          {!stopped && !o.doneAt && o.payment !== "paid" && o.totalMinor > 0 && <p className="mt-4 text-[15px] text-(--muted)">{o.method === "delivery" ? "Inspect the goods before you pay. The shop hands them over once you have paid." : "Pay only the way this page shows, and inspect the goods as soon as you get them."} <a href={marketUrl("/policies#customers")} className="whitespace-nowrap underline underline-offset-4">èki policies</a></p>}
        </section>
        {o.style !== "project" && <section className="mt-10">
          <h2 className="text-2xl">{o.riderBy === "customer" ? "Where your rider collects" : o.doneAt ? "When and where" : o.pickup ? "Collecting" : "Delivering to"}</h2>
          <p className="mt-2 whitespace-pre-line break-words">{o.doneAt ? [o.lineAt ? "Today, in line" : booked || "No day given", { shop: [shop.store.name, shop.profile.address, shop.profile.city].filter(Boolean).join(", "), customer: o.address, online: "Online" }[o.doneAt]].join("\n") : o.pickup ? shop.settings.pickupNote || `${shop.store.name} will tell you where and when.` : `${o.name}\n${o.address}\n${o.area}`}</p>
          {!o.doneAt && booked && <p className="mt-4">You asked for the service on {booked}.</p>}
          {o.riderBy === "shop" && o.riderName && <p className="mt-4">Your rider is <strong className="font-semibold">{o.riderName}</strong>. <a className="font-medium underline underline-offset-4" href={`tel:${o.riderPhone.replace(/[^\d+]/g, "")}`}>Call {o.riderPhone}</a></p>}
          {o.riderBy === "customer" && o.riderName && <p className="mt-4">Your rider is <strong className="font-semibold">{o.riderName}</strong>, {o.riderPhone}.</p>}
          {trip && trip.status !== "withdrawn" && <p className="mt-4 rounded-[min(var(--card-r),0.8rem)] bg-(--tile) p-4 font-medium">{jobText(trip)}{trip.riderPlate && ` Number plate ${trip.riderPlate}.`}</p>}
          {trip && (trip.status === "asked" || trip.status === "accepted") && <StopAsking orderKey={key} />}
          {o.riderBy === "customer" && at >= 0 && at < 4 && !(trip && isActive(trip.status)) && !o.riderName && found.delivery && found.delivery.people.length > 0 && <AskForm key={trip?.id} orderKey={key} currency={o.currency} people={found.delivery.people.map((p) => ({ id: p.id, text: `${p.name}, ${vehicles[p.vehicle].toLowerCase()}. ${p.areas}` }))} />}
          {o.riderBy === "customer" && at >= 0 && at < 4 && !(trip && isActive(trip.status)) && <RiderForm orderKey={key} name={o.riderName} phone={o.riderPhone} ready={o.status === "ready"} />}
        </section>}
        <section className="mt-10">
          <h2 className="text-2xl">What has happened</h2>
          <ul className="mt-3 space-y-1.5">{events.map((x) => <li key={x.id} className="flex flex-wrap justify-between gap-x-4"><span>{names[x.what] ?? statusName({ ...o, declined: false, status: x.what as never }) ?? x.what}</span><span className="text-(--muted)">{when(x.at)}</span></li>)}</ul>
        </section>
        <div className="mt-10 flex flex-wrap gap-3">
          {o.payment === "paid" && <a href={`${base}/order/${key}/receipt`} className="shop-btn">Get your receipt</a>}
          {chat && <a href={chat} rel="noreferrer" className="shop-btn-quiet">Message the shop</a>}
          {mayMove(o) && o.startsAt && +o.startsAt > +now && o.source === "online" && lines.every((l) => l.productId) && <MoveForm orderKey={key} storeId={storeId} asked={JSON.stringify(lines.map((l) => ({ product: l.productId, variant: l.variantId, quantity: l.quantity })))} place={o.doneAt ?? "shop"} />}
          {mayCancel(o) && !back && (o.source === "online" || o.lineAt) && <CancelButton orderKey={key} what={o.lineAt ? "place in the line" : o.doneAt && !job ? "booking" : "order"} />}
        </div>
        {mayAskRefund(o, requests) && <RefundForm orderKey={key} shop={shop.store.name} />}
        <p className="mt-6 text-[15px] text-(--muted)">Keep this page&apos;s address to come back to your order. Anyone who has it can see these details.</p>
      </main>
    </Look>
  );
}
