import { asc } from "drizzle-orm";
import Link from "next/link";
import type { ReactNode } from "react";
import { Area, Choose, Form, Input, Tick } from "@/components/form";
import { Submit } from "@/components/submit";
import { Notice } from "@/components/ui";
import { asStore } from "@/db/client";
import { daysOff, deliveryAreas, storeSettings } from "@/db/schema";
import { env } from "@/lib/env";
import { moneyIn } from "@/modules/orders/checkout";
import type { Bank } from "@/modules/payments/gateway";
import { gateway } from "@/modules/payments/gateways";
import { addArea, removeArea, saveBank, saveHours, saveNotices, savePayOnDelivery, saveCustomerRider, savePickup, saveSearch, switchOnline } from "@/modules/stores/business-actions";
import { addDayOff, removeDayOff, saveDiary } from "@/modules/stores/service-actions";
import { worksBySlot } from "@/modules/orders/board";
import { SERVICES } from "@/modules/stores/kinds";
import { dayIn } from "@/modules/orders/ways";
import { can } from "@/modules/stores/permissions";
import { readStore, requireStore } from "@/modules/stores/service";
import { Manage } from "../manage";
import { PublishForm } from "../setup/[step]/forms";
import { PaystackForm } from "./paystack";

export const metadata = { title: "Settings" };
const Part = ({ id, title, lead, children }: { id: string; title: string; lead?: string; children: ReactNode }) => (
  <section id={id} className="scroll-mt-20 border-t-2 border-line pt-7"><h2 className="text-2xl">{title}</h2>{lead && <p className="mt-1.5 text-soft">{lead}</p>}<div className="mt-5">{children}</div></section>
);
const days = ["Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday", "Sunday"];

export default async function Page({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const { role } = await requireStore(id, "store.edit");
  const { current: { store, profile, country }, s, areas, off, bySlot } = await asStore(id, async (tx) => ({ current: await readStore(tx), s: (await tx.select().from(storeSettings))[0]!, areas: await tx.select().from(deliveryAreas).orderBy(asc(deliveryAreas.sort)), off: await tx.select().from(daysOff).orderBy(asc(daysOff.day)), bySlot: await worksBySlot(tx) }));
  const books = bySlot || store.category === SERVICES;
  const today = dayIn(country.timezone);
  const money = (minor: number) => moneyIn(country, minor, store.currency);
  const bank = can(role, "bank.edit");
  let banks: Bank[] = [];
  if (bank && env.paystackKey) banks = await gateway.banks(store.currency).catch(() => []);
  const base = `/stores/${id}`;
  const box = "h-5 w-5 shrink-0 accent-market-deep";
  return (
    <Manage id={id} title="Settings" active="Settings">
      <div className="max-w-2xl space-y-12">
        <ul className="divide-y divide-line border-y border-line">
          {([["Business details", "Name, phone, email and address", "2"], ["Shop address", "The link customers visit", "3"], ["Logo and colour", "Shown across your shop", "5"], ["Category", "What customers find you under", "1"]] as const).map(([title, text, step]) => <li key={title}><Link href={`${base}/setup/${step}`} className="flex min-h-14 flex-wrap items-center justify-between gap-x-5 px-1 py-2.5 hover:bg-sheet"><span className="font-display font-medium text-market-deep underline decoration-2 underline-offset-4">{title}</span><span className="text-soft">{text}</span></Link></li>)}
        </ul>

        <Part id="delivery" title="Delivery and collection" lead="Agree with your customers who books the dispatch rider. For the areas you list here, you do, and they see your price before they pay.">
          {areas.length > 0 && <ul className="mb-6 divide-y divide-line border-y border-line">{areas.map((a) => <li key={a.id} className="flex items-center justify-between gap-4 px-1 py-2.5"><span className="min-w-0"><span className="font-medium">{a.name}</span>{a.note && <span className="block text-[15px] text-soft">{a.note}</span>}</span><span className="flex shrink-0 items-center gap-5 tabular-nums">{a.feeMinor ? money(a.feeMinor) : "Free"}<form action={removeArea.bind(null, id, a.id)}><Submit busy="Removing" className="link">Remove<span className="sr-only"> {a.name}</span></Submit></form></span></li>)}</ul>}
          <Form action={addArea.bind(null, id)} button="Add area" look="btn-quiet">
            <div className="grid gap-5 sm:grid-cols-2"><Input label="Where do you deliver?" name="name" maxLength={60} hint="Like: Ikeja, or Outside Lagos." /><Input label={`Delivery price (${store.currency})`} name="fee" inputMode="decimal" /></div>
            <Input label="How long does it take? (optional)" name="note" maxLength={100} hint="Like: 1 to 2 days." />
          </Form>
          <div className="mt-8"><Form action={savePickup.bind(null, id)} button="Save collection" look="btn-quiet"><Tick name="pickup" initial={s.pickup}>Customers can collect from me</Tick><Area label="Where and when to collect (optional)" name="note" rows={2} maxLength={300} initial={s.pickupNote} /></Form></div>
          <div className="mt-8"><Form action={saveCustomerRider.bind(null, id)} button="Save rider choice" look="btn-quiet"><Tick name="rider" initial={s.customerRider}>Customers can send their own rider</Tick><p className="text-soft">They book and pay the rider, and tell you who is coming. The rider collects from the place above.</p></Form></div>
        </Part>

        <Part id="payment" title="Getting paid" lead="Checkout opens once one of these is on and you have a way to deliver.">
          <div className="space-y-10">
            <div>
              <h3 className="mb-1 text-xl">Online payment</h3>
              {!env.paystackKey ? <p className="text-soft">Card and USSD payment is not available on èki yet. Use bank transfer or pay on delivery for now.</p> : (
                <>
                  <p className="mb-4 text-soft">Customers pay by card, transfer or USSD through Paystack. The money goes to your bank, not to èki. Paystack takes its fee from each payment.</p>
                  {s.paystackSubaccount && <div className="mb-5"><Notice tone="plain">{s.payOnline ? "On" : "Off"}. Paid to {s.payoutName}, {s.payoutBank}, account ending {s.payoutLast4}.</Notice>{bank && <form action={switchOnline.bind(null, id, !s.payOnline)} className="mt-3"><Submit busy="Saving" className="link">{s.payOnline ? "Turn online payment off" : "Turn online payment on"}</Submit></form>}</div>}
                  {bank ? banks.length ? <details open={!s.paystackSubaccount}><summary className="link cursor-pointer">{s.paystackSubaccount ? "Use a different account" : "Add your bank account"}</summary><div className="mt-4"><PaystackForm storeId={id} banks={banks} /></div></details> : <Notice tone="bad">Paystack is not answering, so the list of banks cannot be shown. Refresh in a few minutes.</Notice> : <p className="text-soft">Only the owner can change the bank account.</p>}
                </>
              )}
            </div>
            <div>
              <h3 className="mb-1 text-xl">Bank transfer</h3>
              <p className="mb-4 text-soft">Customers see this account after they order. You check your bank and confirm the payment yourself.</p>
              {bank ? (
                <Form action={saveBank.bind(null, id)} button="Save bank transfer" look="btn-quiet">
                  <Tick name="transfer" initial={s.payTransfer}>Accept bank transfers</Tick>
                  <div className="grid gap-5 sm:grid-cols-2"><Input label="Bank" name="bankName" maxLength={80} initial={s.bankName} /><Input label="Account number" name="bankAccountNumber" inputMode="numeric" maxLength={40} initial={s.bankAccountNumber} /></div>
                  <Input label="Name on the account" name="bankAccountName" maxLength={120} initial={s.bankAccountName} />
                </Form>
              ) : <p>{s.payTransfer ? `On. Paid to ${s.bankAccountName}, ${s.bankName}, account ending ${s.bankAccountNumber.slice(-4)}.` : "Off."} Only the owner can change this.</p>}
            </div>
            <div>
              <h3 className="mb-1 text-xl">Pay on delivery</h3>
              <p className="mb-2 text-soft">Customers pay you when they get their order. Some may not be there when you arrive.</p>
              <Form action={savePayOnDelivery.bind(null, id)} button="Save pay on delivery" look="btn-quiet"><Tick name="delivery" initial={s.payOnDelivery}>Accept payment on delivery or collection</Tick></Form>
            </div>
          </div>
        </Part>

        <Part id="hours" title={books ? "Working hours" : "Opening hours"} lead={books ? "Appointments and your line follow these hours. They also show at the bottom of your shop." : "Shown at the bottom of your shop. Customers can still order at any time."}>
          <Form action={saveHours.bind(null, id)} button="Save hours" look="btn-quiet">
            <ul className="space-y-2">{days.map((day, i) => { const h = profile.hours?.[i]; return <li key={day} className="grid grid-cols-[8.5rem_1fr] items-center gap-3 max-sm:grid-cols-1 max-sm:gap-1"><label className="flex min-h-11 items-center gap-3 font-medium"><input type="checkbox" name={`open-${i}`} defaultChecked={Boolean(h)} className={box} />{day}</label><span className="flex items-center gap-2"><input type="time" name={`from-${i}`} defaultValue={h?.[0] ?? "09:00"} aria-label={`${day}, opens`} className="input !w-auto" /> to <input type="time" name={`to-${i}`} defaultValue={h?.[1] ?? "18:00"} aria-label={`${day}, closes`} className="input !w-auto" /></span></li>; })}</ul>
          </Form>
        </Part>

        {books && (
          <Part id="bookings" title="Bookings" lead="How people book a time with you, and how your line works.">
            {!profile.hours && <div className="mb-5"><Notice tone="plain">Save your <a className="link" href="#hours">working hours</a> first. Without them there are no times to book.</Notice></div>}
            <Form action={saveDiary.bind(null, id)} button="Save bookings" look="btn-quiet">
              <Input label="How many people can you serve at the same time?" name="chairs" inputMode="numeric" maxLength={2} initial={String(s.chairs)} hint="Count the people working, like 3 barbers." />
              <div className="grid gap-5 sm:grid-cols-3">
                <Choose label="Offer a time every" name="slotMinutes" initial={String(s.slotMinutes)} options={[["15", "15 minutes"], ["30", "30 minutes"], ["60", "Hour"]]} />
                <Choose label="Book at least" name="noticeMinutes" initial={String(s.noticeMinutes)} options={[["0", "Any time before"], ["30", "30 minutes before"], ["60", "1 hour before"], ["120", "2 hours before"], ["240", "4 hours before"], ["1440", "1 day before"], ["2880", "2 days before"]]} />
                <Choose label="Book up to" name="bookDays" initial={String(s.bookDays)} options={[["7", "1 week ahead"], ["14", "2 weeks ahead"], ["30", "1 month ahead"], ["60", "2 months ahead"], ["90", "3 months ahead"]]} />
              </div>
              <Tick name="instant" initial={s.instant}>Book a free time at my place at once, without asking me</Tick>
              <Tick name="walkIns" initial={s.walkIns}>Let people join today&apos;s line from their phone</Tick>
              <h3 className="pt-3 text-xl">Home visits</h3>
              <p className="!mt-1 text-soft">For services you do at the customer&apos;s place. You always agree these before they are booked.</p>
              <div className="grid gap-5 sm:grid-cols-2">
                <Input label={`What do you charge to come? (${store.currency})`} name="visitFee" inputMode="decimal" initial={s.visitFeeMinor === null ? "" : (s.visitFeeMinor / 10 ** country.currencyDecimals).toFixed(country.currencyDecimals).replace(/\.0+$/, "")} hint="Added to their total. Use 0 if it is free. Leave it empty to agree it each time." />
                <Choose label="Time to get there" name="visitTravelMinutes" initial={String(s.visitTravelMinutes)} hint="Kept free before and after each visit." options={[["0", "None"], ["15", "15 minutes"], ["30", "30 minutes"], ["45", "45 minutes"], ["60", "1 hour"], ["90", "1 hour 30 minutes"], ["120", "2 hours"]]} />
              </div>
              <Input label="Where do you go? (optional)" name="visitPlaces" maxLength={200} initial={s.visitPlaces} hint="Like: Lekki, Ajah and Victoria Island." />
            </Form>
            <h3 className="mb-1 mt-9 text-xl">Days off</h3>
            <p className="mb-4 text-soft">Holidays and days away. Nobody can book them.</p>
            {off.some((d) => d.day >= today) && <ul className="mb-5 divide-y divide-line border-y border-line">{off.filter((d) => d.day >= today).map((d) => <li key={d.day} className="flex items-center justify-between gap-4 px-1 py-2"><span className="font-medium">{new Intl.DateTimeFormat(country.locale, { weekday: "long", day: "numeric", month: "long", year: "numeric", timeZone: "UTC" }).format(new Date(`${d.day}T12:00:00Z`))}</span><form action={removeDayOff.bind(null, id, d.day)}><Submit busy="Removing" className="link py-2">Remove<span className="sr-only"> {d.day}</span></Submit></form></li>)}</ul>}
            <Form action={addDayOff.bind(null, id)} button="Add day off" look="btn-quiet"><Input label="Day" name="day" type="date" min={today} max={dayIn(country.timezone, 365)} /></Form>
          </Part>
        )}

        <Part id="messages" title="Notifications" lead={env.resendKey ? "News always shows on your home page. These go by email as well." : "News always shows on your home page. Email is not switched on at èki yet, and will follow these choices when it is."}>
          <Form action={saveNotices.bind(null, id)} button="Save notifications" look="btn-quiet">
            <Tick name="orders" initial={s.emailOrders}>Email my shop about new orders</Tick>
            <Tick name="customers" initial={s.emailCustomers}>Email customers as their order moves along</Tick>
            <Input label="Tell me when this many or fewer are left" name="low" inputMode="numeric" initial={String(s.lowStock)} />
          </Form>
        </Part>

        <Part id="search" title="Search results" lead="How your shop reads on Google and when its link is shared. Leave these empty to use your name and headline.">
          <Form action={saveSearch.bind(null, id)} button="Save search results" look="btn-quiet"><Input label="Title" name="seoTitle" maxLength={70} initial={profile.seoTitle} /><Area label="Description" name="seoDescription" rows={2} maxLength={160} initial={profile.seoDescription} /></Form>
        </Part>

        {store.publishedAt && can(role, "store.close") && <Part id="close" title="Close this shop" lead="Customers will no longer see it. Everything you have added stays, orders already placed can be finished, and you can open again when you want."><PublishForm id={id} open={false} label="Close my shop" className="btn-danger" /></Part>}
      </div>
    </Manage>
  );
}
