import type { ReactNode } from "react";
import { notFound, redirect } from "next/navigation";
import { after } from "next/server";
import { marketUrl, shopBase, shopUrl } from "@/lib/shop-url";
import { expireOrder, mayAskRefund, moneyIn, orderForCustomer, shopOfOrder } from "@/modules/orders/checkout";
import { tell } from "@/modules/orders/messages";
import { bookedText } from "@/modules/orders/ways";
import { methodFor, paymentName, statusName } from "@/modules/orders/workflow";
import { confirmPayment } from "@/modules/payments/service";
import { readStyle } from "@/modules/storefront/catalogue";
import { layoutOf } from "@/modules/storefront/designs";
import { DemoNote, Look } from "@/modules/storefront/storefront";
import { CancelButton, EmptyBag, PayButton, RefundForm, RiderForm, SentButton, Watch } from "./buttons";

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
  // A sale made in person has nothing to follow, only its receipt.
  if (found.order.source === "counter") redirect(shopUrl(found.shop.slug, `/order/${key}/receipt`));
  const base = await shopBase();
  const late = found.order.holdUntil && +found.order.holdUntil < Date.now();
  // Coming back from Paystack proves nothing. Ask Paystack.
  if (found.payment?.status === "started" && (back || late)) await confirmPayment(found.payment.reference);
  const { storeId } = found;
  if (late && (await expireOrder(storeId, key))) after(() => tell(storeId, key, "expired"));
  if (back || late) found = (await load(key))!;

  const { order: o, shop, lines, events, payment, refunds, requests } = found;
  const request = requests[0];
  const money = (minor: number) => moneyIn(shop.country, minor, o.currency);
  const when = (date: Date) => new Intl.DateTimeFormat(shop.country.locale, { day: "numeric", month: "long", hour: "2-digit", minute: "2-digit", timeZone: shop.country.timezone }).format(date);
  const tel = shop.profile.phone.replace(/[^\d+]/g, "");
  const chat = tel && `https://wa.me/${tel.startsWith("+") ? tel.slice(1) : tel.startsWith("0") ? shop.country.dialCode.slice(1) + tel.slice(1) : tel}?text=${encodeURIComponent(`Hello ${shop.store.name}, about my order ${o.number}`)}`;
  const stopped = o.status === "cancelled" || o.status === "expired";
  const booked = bookedText(o, shop.country.locale);
  const steps = o.doneAt ? (["new", "accepted", "completed"] as const) : o.pickup ? (["new", "accepted", "preparing", "ready", "completed"] as const) : (["new", "accepted", "preparing", "ready", "sent", "completed"] as const);
  const at = steps.findIndex((s) => s === o.status);
  const names: Record<string, string> = { placed: "Order placed", paid: "Payment received", claimed: "You said the money is sent", unclaimed: "The shop has not found your payment yet", refunded: "Refund made", declined: "Order turned down", refund_asked: "You asked for a refund", refund_declined: "The shop answered your refund request" };
  const [title, lead]: [string, ReactNode] =
    o.status === "waiting" ? (back ? ["Checking your payment", "This can take a minute. This page updates by itself."] : ["Finish paying", o.holdUntil && <>Your {o.doneAt ? "booking is" : "goods are"} held until {when(o.holdUntil)}.</>])
    : o.status === "expired" ? (o.payment === "paid" ? ["Your payment came late", `The goods sold out before it arrived. ${shop.store.name} will refund you or agree something else with you.`] : ["This order ran out of time", "It was not paid in time, so the goods went back on sale. If money has left your account, message the shop with your order number."])
    : o.status === "cancelled" ? [o.declined ? `${shop.store.name} could not take this order` : "This order is cancelled", o.cancelReason]
    : o.status === "completed" ? ["All done", `Thank you, ${o.name.split(" ")[0]}.`]
    : [o.status === "new" ? `Thank you, ${o.name.split(" ")[0]}` : statusName(o), o.doneAt ? (o.status === "new" ? `${shop.store.name} has your booking and will agree the day with you.` : booked) : o.status === "new" ? `${shop.store.name} has your order.` : ""];
  return (
    <Look color={shop.profile.color} layout={layoutOf(shop.store.layout)} style={readStyle(shop.store.style)}>
      <EmptyBag storeId={found.storeId} />
      {shop.store.demo && <DemoNote>Do not send real money. Nothing will be delivered.</DemoNote>}
      <header className="mx-auto w-full max-w-3xl px-4 py-5 md:px-6"><a href={base || "/"} className="font-display text-2xl font-bold tracking-[-0.03em]">{shop.store.name}</a></header>
      <main className="mx-auto w-full max-w-3xl px-4 pb-20 pt-4 md:px-6">
        <p className="font-medium text-(--muted)">{o.doneAt ? "Booking" : "Order"} {o.number}</p>
        <h1 className="mt-1 text-[clamp(2rem,7vw,3.5rem)]">{title}</h1>
        {lead && <p className="mt-3 text-lg">{lead}</p>}
        {o.status === "waiting" && back && <Watch />}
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

        <section className="mt-10">
          <h2 className="text-2xl">{o.doneAt ? "What you booked" : "What you ordered"}</h2>
          <ul className="mt-3 divide-y divide-(--line) border-y border-(--line)">
            {lines.map((l) => <li key={l.id} className="flex justify-between gap-4 py-3"><span className="min-w-0 break-words">{l.quantity} x {l.name}{l.choices && <span className="block text-[15px] text-(--muted)">{l.choices}</span>}</span><span className="tabular-nums">{money(l.priceMinor * l.quantity)}</span></li>)}
          </ul>
          <dl className="mt-4 space-y-1.5 tabular-nums [&>div]:flex [&>div]:justify-between">
            {o.discountMinor > 0 && <div><dt>Discount ({o.discountCode})</dt><dd>-{money(o.discountMinor)}</dd></div>}
            {!o.doneAt && <div><dt>{o.riderBy === "customer" ? "Your own rider" : o.pickup ? "Collecting it yourself" : `Delivery to ${o.area}`}</dt><dd>{o.riderBy === "customer" ? "You pay them" : o.deliveryMinor ? money(o.deliveryMinor) : "Free"}</dd></div>}
            <div className="font-display text-xl font-semibold"><dt>Total</dt><dd>{money(o.totalMinor)}</dd></div>
            <div className="text-(--muted)"><dt>{methodFor(o)}</dt><dd>{paymentName(o)}</dd></div>
            {refunds.filter((r) => r.status !== "failed").map((r, i) => <div key={i}><dt>{r.status === "done" ? "Refunded" : "Refund on its way"}</dt><dd>{money(r.amountMinor)}</dd></div>)}
          </dl>
          {!stopped && !o.doneAt && o.payment !== "paid" && o.totalMinor > 0 && <p className="mt-4 text-[15px] text-(--muted)">{o.method === "delivery" ? "Inspect the goods before you pay. The shop hands them over once you have paid." : "Pay only the way this page shows, and inspect the goods as soon as you get them."} <a href={marketUrl("/policies#customers")} className="whitespace-nowrap underline underline-offset-4">èki policies</a></p>}
        </section>
        <section className="mt-10">
          <h2 className="text-2xl">{o.riderBy === "customer" ? "Where your rider collects" : o.doneAt ? "When and where" : o.pickup ? "Collecting" : "Delivering to"}</h2>
          <p className="mt-2 whitespace-pre-line break-words">{o.doneAt ? [booked || "No day given", { shop: [shop.store.name, shop.profile.address, shop.profile.city].filter(Boolean).join(", "), customer: o.address, online: "Online" }[o.doneAt]].join("\n") : o.pickup ? shop.settings.pickupNote || `${shop.store.name} will tell you where and when.` : `${o.name}\n${o.address}\n${o.area}`}</p>
          {!o.doneAt && booked && <p className="mt-4">You asked for the service on {booked}.</p>}
          {o.riderBy === "shop" && o.riderName && <p className="mt-4">Your rider is <strong className="font-semibold">{o.riderName}</strong>. <a className="font-medium underline underline-offset-4" href={`tel:${o.riderPhone.replace(/[^\d+]/g, "")}`}>Call {o.riderPhone}</a></p>}
          {o.riderBy === "customer" && o.riderName && <p className="mt-4">Your rider is <strong className="font-semibold">{o.riderName}</strong>, {o.riderPhone}.</p>}
          {o.riderBy === "customer" && at >= 0 && at < 4 && <RiderForm orderKey={key} name={o.riderName} phone={o.riderPhone} ready={o.status === "ready"} />}
        </section>
        <section className="mt-10">
          <h2 className="text-2xl">What has happened</h2>
          <ul className="mt-3 space-y-1.5">{events.map((x) => <li key={x.id} className="flex flex-wrap justify-between gap-x-4"><span>{names[x.what] ?? statusName({ ...o, declined: false, status: x.what as never }) ?? x.what}</span><span className="text-(--muted)">{when(x.at)}</span></li>)}</ul>
        </section>
        <div className="mt-10 flex flex-wrap gap-3">
          {o.payment === "paid" && <a href={`${base}/order/${key}/receipt`} className="shop-btn">Get your receipt</a>}
          {chat && <a href={chat} rel="noreferrer" className="shop-btn-quiet">Message the shop</a>}
          {o.payment === "unpaid" && (o.status === "waiting" || o.status === "new") && !back && <CancelButton orderKey={key} what={o.doneAt ? "booking" : "order"} />}
        </div>
        {mayAskRefund(o, requests) && <RefundForm orderKey={key} shop={shop.store.name} />}
        <p className="mt-6 text-[15px] text-(--muted)">Keep this page&apos;s address to come back to your order. Anyone who has it can see these details.</p>
      </main>
    </Look>
  );
}
