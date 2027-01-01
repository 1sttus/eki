import { desc, isNull } from "drizzle-orm";
import Link from "next/link";
import { dayName, Notice } from "@/components/ui";
import { asStore } from "@/db/client";
import { deliveryAreas, notices, storeSettings } from "@/db/schema";
import { env } from "@/lib/env";
import { marketUrl, shopUrl } from "@/lib/shop-url";
import { readListing } from "@/modules/marketplace/listing";
import { moneyIn } from "@/modules/orders/checkout";
import { diarySaved } from "@/modules/orders/board";
import { listOrders } from "@/modules/orders/manage";
import { paymentName, statusName } from "@/modules/orders/workflow";
import { tidyShop } from "@/modules/payments/service";
import { readNotices } from "@/modules/stores/business-actions";
import { listCustomers, lowStock, periods, readFigures, readPeriod } from "@/modules/stores/figures";
import { can } from "@/modules/stores/permissions";
import { StorePicture } from "@/modules/stores/store-picture";
import { listProducts, missingForPublish, readStore, requireStore } from "@/modules/stores/service";
import { SalesChart } from "./chart";
import { dateIn, Manage, Status } from "./manage";
import { MarketPlace } from "./market";
import { PublishForm } from "./setup/[step]/forms";

export const metadata = { title: "Your shop" };
export default async function Page({ params, searchParams }: { params: Promise<{ id: string }>; searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  const { id } = await params;
  const query = await searchParams;
  const { role } = await requireStore(id, "store.view");
  await tidyShop(id);
  const contacts = can(role, "orders.contacts"), people = can(role, "customers.view"), edit = can(role, "store.edit");
  const { current, period, figures, low, latest, customers, news, products, settings, areas, listing, diary } = await asStore(id, async (tx) => {
    const current = await readStore(tx);
    const period = readPeriod(query, current.country.timezone);
    return {
      current, period, figures: await readFigures(tx, period, current.country.timezone), low: await lowStock(tx, 6), latest: (await listOrders(tx, "all", "", 1, false)).rows.filter((o) => o.status !== "expired").slice(0, 5),
      customers: people ? (await listCustomers(tx, "", 1, 5)).rows : [], news: await tx.select().from(notices).where(isNull(notices.readAt)).orderBy(desc(notices.id)).limit(6),
      products: await listProducts(tx), settings: (await tx.select().from(storeSettings))[0]!, areas: await tx.select({ id: deliveryAreas.id }).from(deliveryAreas).limit(1), listing: await readListing(tx), diary: await diarySaved(tx),
    };
  });
  const { store, country, slug, profile } = current;
  const base = `/stores/${id}`;
  const missing = missingForPublish(current);
  const live = store.publishedAt && !store.suspendedAt;
  const address = slug && shopUrl(slug);
  const money = (minor: number) => moneyIn(country, minor, store.currency);
  const pays = settings.payTransfer || settings.payOnDelivery || (settings.payOnline && Boolean(env.paystackKey));
  const todo: [string, string, string][] = !edit ? [] : [
    ...(products.length ? [] : [[store.category === "services" ? "Add your first service" : "Add your first product", "Customers can only buy what they can see.", `${base}/products`] as [string, string, string]]),
    ...(diary.days && !diary.at ? [["Check when you can be booked", "People can book your working hours. Check your hours, how many you serve at once and whether you do home visits.", `${base}/settings#bookings`] as [string, string, string]] : []),
    // A new shop starts with collecting and paying in person, so that it can take orders at once.
    ...(areas.length || settings.pickupNote || settings.customerRider || (products.length && products.every((p) => p.serviceAt)) ? [] : [["Say how orders reach people", settings.pickup ? "For now customers collect from you. Say where, or add the areas you deliver to and your prices." : "Add the areas you deliver to, or let people collect.", `${base}/settings#delivery`] as [string, string, string]]),
    ...(settings.payTransfer || settings.payOnline ? [] : [["Choose how you get paid", pays ? "For now customers pay you in person. Add your bank account so they can pay before you send anything." : "Checkout opens once you do. Until then, orders reach you as messages.", `${base}/settings#payment`] as [string, string, string]]),
  ];
  const tiles: [string, string | number, string?][] = [
    ["Orders", figures.total], ["To do", figures.pending, `${base}/orders`], ["Completed", figures.completed, `${base}/orders?show=completed`], ["Cancelled", figures.cancelled, `${base}/orders?show=stopped`],
    ["Products", products.filter((p) => !p.hidden).length, `${base}/products`], ["Low in stock", low.length > 5 ? "6+" : low.length, `${base}/stock?show=low`],
  ];
  const h2 = "mb-3 text-2xl";
  return (
    <Manage id={id} title={store.name || "Unnamed shop"} active="Home" aside={live ? <a className="btn-quiet" href={address!}>Visit shop</a> : <a className="btn-quiet" href={`${base}/preview`} target="_blank">Preview</a>}>
      <div className="space-y-10">
        {(query.saved || (query.opened && live)) && <Notice tone="good">{query.opened ? "Your shop is open. Share the address below." : "Saved"}</Notice>}
        {store.suspendedAt && <Notice tone="bad">èki has suspended this shop, so customers cannot see it. Reason: {store.suspendedReason}</Notice>}
        {live ? <p className="-mt-4"><a className="link break-all text-lg" href={address!}>{address!.replace(/^https?:\/\/(www\.)?/, "")}</a></p> : !store.suspendedAt && (
          <section className="bg-market-deep p-6 text-white">
            <h2 className="text-2xl">Your shop is not open yet</h2>
            <div className="mt-4 [&_.btn]:bg-white [&_.btn]:text-ink">{missing.length ? edit && <Link className="btn" href={`${base}/setup/${missing[0]!.step}`}>{missing[0]!.text}</Link> : can(role, "store.publish") && <PublishForm id={id} open label="Open my shop" />}</div>
          </section>
        )}
        {todo.length > 0 && (
          <section>
            <h2 className={h2}>Get ready to sell</h2>
            <ul className="divide-y divide-line border-y border-line">{todo.map(([title, text, href]) => <li key={title}><Link href={href} className="block px-1 py-3.5 hover:bg-sheet"><span className="block font-display text-lg font-medium text-market-deep underline decoration-2 underline-offset-4">{title}</span><span className="text-soft">{text}</span></Link></li>)}</ul>
          </section>
        )}
        {edit && (
          <section>
            <h2 className={h2}>Your store picture</h2>
            <StorePicture id={id} coverId={profile.coverId} name={store.name || "Your shop"} color={profile.color} images={products.flatMap((p) => p.imageId && !p.hidden ? [`/stores/${id}/media/${p.imageId}`] : []).slice(0, 4)} />
          </section>
        )}
        {live && !store.demo && <MarketPlace id={id} place={listing.place} until={listing.paidUntil && dayName(listing.paidUntil)} reason={listing.reason} market={marketUrl()} may={can(role, "store.publish")} />}
        {news.length > 0 && (
          <section>
            <div className="flex items-end justify-between gap-4"><h2 className={h2}>New</h2><form action={readNotices.bind(null, id)}><button className="link py-2">Clear these</button></form></div>
            <ul className="divide-y divide-line border-y border-line">
              {news.map((n) => { const text = contacts ? n.text : n.kind === "stock" ? n.text : "An order has news"; const href = n.orderId ? `${base}/orders/${n.orderId}` : n.productId ? `${base}/stock?show=low` : base; return <li key={n.id}><Link href={href} className="flex flex-wrap items-baseline justify-between gap-x-5 px-1 py-3 hover:bg-sheet"><span className={`font-medium ${n.kind === "problem" ? "text-red" : ""}`}>{text}</span><span className="text-[15px] text-soft">{dateIn(country, n.at)}</span></Link></li>; })}
            </ul>
          </section>
        )}
        <section>
          <div className="flex flex-wrap items-end justify-between gap-x-6 gap-y-3">
            <h2 className="text-2xl">Sales</h2>
            <nav aria-label="Dates"><ul className="flex flex-wrap gap-1">{(["today", "7", "30", "90"] as const).map((key) => <li key={key}><Link href={`${base}?days=${key}`} scroll={false} aria-current={period.key === key ? "page" : undefined} className="block px-3.5 py-2 text-[15px] font-medium hover:bg-sheet aria-[current=page]:bg-ink aria-[current=page]:text-white">{periods[key]}</Link></li>)}</ul></nav>
          </div>
          <details className="mt-1" open={period.key === "custom"}>
            <summary className="link cursor-pointer text-[15px]">Choose dates</summary>
            <form className="mt-3 flex flex-wrap items-end gap-3"><input type="hidden" name="days" value="custom" /><label className="text-[15px] font-medium">From<input type="date" name="from" defaultValue={period.from} required className="input mt-1" /></label><label className="text-[15px] font-medium">To<input type="date" name="to" defaultValue={period.to} required className="input mt-1" /></label><button className="btn-quiet">Show</button></form>
          </details>
          <p className="mt-5 font-display text-5xl font-semibold tracking-[-0.03em]">{money(figures.sales)}</p>
          <p className="mt-1.5 text-soft">{figures.paid ? `Money received from ${figures.paid} paid ${figures.paid === 1 ? "order" : "orders"}${figures.refunded ? `, after ${money(figures.refunded)} refunded` : ""}.` : "No payments received in this time."}</p>
          {figures.paid > 0 && period.key !== "today" && <div className="mt-4"><SalesChart days={figures.days} money={{ currency: store.currency, decimals: country.currencyDecimals, locale: country.locale }} /></div>}
          <dl className="mt-7 grid grid-cols-2 gap-px overflow-hidden bg-line outline outline-line sm:grid-cols-3 xl:grid-cols-6">
            {tiles.map(([name, n, href]) => <div key={name} className="relative flex flex-col-reverse justify-end bg-white p-4 hover:bg-sheet"><dt className="text-[15px] text-soft">{href ? <Link href={href} className="after:absolute after:inset-0">{name}</Link> : name}</dt><dd className="font-display text-3xl font-semibold">{n}</dd></div>)}
          </dl>
        </section>
        <div className="grid gap-10 xl:grid-cols-2">
          <section>
            <h2 className={h2}>Latest orders</h2>
            {latest.length ? <ul className="divide-y divide-line border-y border-line">{latest.map((o) => <li key={o.id} className="relative flex items-center justify-between gap-4 px-1 py-3 hover:bg-sheet"><span className="min-w-0"><Link href={`${base}/orders/${o.id}`} className="block truncate font-medium after:absolute after:inset-0">{o.number}{contacts && ` ${o.name}`}</Link><span className="block text-[15px] text-soft">{money(o.totalMinor)}, {paymentName(o).toLowerCase()}</span></span><Status status={o.status}>{statusName(o)}</Status></li>)}</ul> : <p className="text-soft">Orders appear here as they come in.</p>}
          </section>
          <section>
            <h2 className={h2}>Selling best</h2>
            {figures.top.length ? <ol className="divide-y divide-line border-y border-line">{figures.top.map((t) => <li key={t.id} className="flex justify-between gap-4 px-1 py-3"><span className="min-w-0 truncate font-medium">{t.name}</span><span className="shrink-0 tabular-nums text-soft">{t.sold} sold, {money(t.money)}</span></li>)}</ol> : <p className="text-soft">Your best sellers show here once orders are paid.</p>}
          </section>
          <section>
            <h2 className={h2}>Low in stock</h2>
            {low.length ? <ul className="divide-y divide-line border-y border-line">{low.map((p) => <li key={p.id + p.choices} className="flex justify-between gap-4 px-1 py-3"><span className="min-w-0 truncate font-medium">{p.name}{p.choices && <span className="font-normal text-soft">, {p.choices}</span>}</span><span className={`shrink-0 tabular-nums ${p.stock ? "text-soft" : "font-semibold text-red"}`}>{p.stock ? `${p.stock} left` : "Sold out"}</span></li>)}</ul> : <p className="text-soft">Nothing is running low.</p>}
          </section>
          {people && <section>
            <h2 className={h2}>Recent customers</h2>
            {customers.length ? <ul className="divide-y divide-line border-y border-line">{customers.map((c) => <li key={c.id} className="relative flex justify-between gap-4 px-1 py-3 hover:bg-sheet"><Link href={`${base}/customers/${c.id}`} className="min-w-0 truncate font-medium after:absolute after:inset-0">{c.name}</Link><span className="shrink-0 text-soft">{c.orders === 1 ? "1 order" : `${c.orders} orders`}</span></li>)}</ul> : <p className="text-soft">People who order from you show here.</p>}
          </section>}
        </div>
      </div>
    </Manage>
  );
}
