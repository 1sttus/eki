import type { ReactNode } from "react";
import { redirect } from "next/navigation";
import { Form } from "@/components/form";
import { Notice } from "@/components/ui";
import { marketUrl } from "@/lib/shop-url";
import { carry } from "@/modules/accounts/join";
import { getPerson } from "@/modules/accounts/session";
import { switchWork, takeStep } from "@/modules/delivery/actions";
import { listJobs, readCourier, type Job } from "@/modules/delivery/people";
import { vehicles } from "@/modules/delivery/words";
import { Shell } from "../shell";
import { DeliverForm } from "./form";

export const metadata = { title: "Deliver with èki" };
const Call = ({ phone, children }: { phone: string; children: ReactNode }) => <a className="link py-1" href={`tel:${phone.replace(/[^\d+]/g, "")}`}>{children}</a>;
const map = (place: string) => `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(place)}`;

/** Signing up to deliver and, once èki has said yes, the deliveries themselves. */
export default async function Page() {
  const person = (await getPerson()) ?? redirect(`/sign-in${carry("/deliver")}`);
  const me = await readCourier(person.id);
  const policies = marketUrl("/policies#delivery");
  if (!me)
    return (
      <Shell tabs>
        <h1 className="text-4xl md:text-5xl">Sign up as a delivery person</h1>
        <p className="mt-4 max-w-prose text-lg">Tell us who you are and where you deliver. èki looks at every request before shops and customers can choose you.</p>
        <div className="mt-8 max-w-xl"><DeliverForm initial={{ name: person.name, phone: person.phone ?? "" }} policies={policies} /></div>
      </Shell>
    );
  const jobs = await listJobs(person.id);
  const asked = jobs.filter((j) => j.status === "asked"), mine = jobs.filter((j) => j.status === "accepted" || j.status === "collected");
  const past = jobs.filter((j) => j.status === "delivered" || j.status === "declined");
  return (
    <Shell tabs>
      <h1 className="text-4xl md:text-5xl">Your deliveries</h1>
      <div className="mt-6 space-y-12">
        {me.status === "waiting" ? <Notice tone="plain">èki is looking at your details. You can be chosen for deliveries once you are approved.</Notice>
          : me.status === "refused" ? <Notice tone="bad">You cannot take deliveries now. {me.reason} Change your details below to ask again.</Notice>
          : (
            <form action={switchWork.bind(null, !me.available)} className="flex flex-wrap items-center justify-between gap-4 bg-mint p-5">
              <p className="text-lg"><strong className="block">{me.available ? "You are taking deliveries" : "You are not taking deliveries"}</strong>{me.available ? "Shops and customers can choose you." : "Nobody can choose you until you turn this on."}</p>
              <button className={me.available ? "btn-quiet" : "btn"}>{me.available ? "Take a break" : "Start taking deliveries"}</button>
            </form>
          )}
        {asked.length > 0 && <section><h2 className="mb-5 text-3xl">New requests</h2><ul className="space-y-4">{asked.map((j) => <JobCard key={j.id} j={j} />)}</ul></section>}
        {mine.length > 0 && <section><h2 className="mb-5 text-3xl">To deliver</h2><ul className="space-y-4">{mine.map((j) => <JobCard key={j.id} j={j} />)}</ul></section>}
        {!asked.length && !mine.length && me.status === "approved" && <p className="text-lg">No deliveries now. When a shop or a customer asks for you, it shows here.</p>}
        {past.length > 0 && (
          <section>
            <h2 className="text-3xl">Before</h2>
            <ul className="mt-4 divide-y divide-line border-y border-line">{past.map((j) => <li key={j.id} className="flex justify-between gap-4 py-3"><span className="min-w-0"><span className="block font-medium">{j.shop}, order {j.number}</span><span className="text-[15px] text-soft">{j.when}. {j.status === "delivered" ? "Delivered" : "You said no"}</span></span><span className="shrink-0 font-semibold tabular-nums">{j.status === "delivered" && j.fee}</span></li>)}</ul>
          </section>
        )}
        <details className="border-t border-line pt-6">
          <summary className="link cursor-pointer text-lg">Your details</summary>
          <p className="mt-3 text-soft">{me.name}, {vehicles[me.vehicle].toLowerCase()}{me.plate && ` ${me.plate}`}. {me.areas}. If you change your name, phone number or vehicle, èki has to approve you again.</p>
          <div className="mt-6 max-w-xl"><DeliverForm initial={me} policies={policies} known /></div>
        </details>
      </div>
    </Shell>
  );
}

function JobCard({ j }: { j: Job }) {
  const line = "grid gap-x-5 border-t border-line py-3 sm:grid-cols-[8.5rem_1fr] [&>dt]:text-soft [&>dd]:min-w-0 [&>dd]:break-words";
  const cash = j.method === "delivery" && !j.paid;
  return (
    <li className="bg-sheet p-5 md:p-6">
      <div className="flex flex-wrap items-baseline justify-between gap-x-6 gap-y-1"><h3 className="font-display text-2xl">{j.shop}, order {j.number}</h3><p className="text-xl font-semibold tabular-nums">{j.fee}</p></div>
      <p className="mb-4 mt-1 text-[15px] text-soft">Asked {j.when}. {j.askedBy === "shop" ? "The shop" : "The customer"} pays you.</p>
      <dl>
        <div className={line}><dt>Collect from</dt><dd>{j.from ? <a className="link" href={map(j.from)} target="_blank" rel="noreferrer">{j.from}</a> : "Ask the shop for the address"}{j.fromNote && <span className="block whitespace-pre-line">{j.fromNote}</span>}{j.shopPhone && <span className="block"><Call phone={j.shopPhone}>Call the shop</Call></span>}</dd></div>
        <div className={line}><dt>Bring to</dt><dd>{j.status === "asked" ? j.to : <a className="link" href={map(j.to)} target="_blank" rel="noreferrer">{j.to}</a>}{j.customerPhone && <span className="block">{j.customer}. <Call phone={j.customerPhone}>Call {j.customerPhone}</Call></span>}</dd></div>
        <div className={line}><dt>What it is</dt><dd>{j.items}</dd></div>
        {j.note && <div className={line}><dt>Note</dt><dd>{j.note}</dd></div>}
        {j.status !== "asked" && <div className={line}><dt>Payment</dt><dd className="font-medium">{j.paid ? "Paid. You can hand the goods over." : cash ? `Not paid. The customer pays ${j.toPay} before they get the goods. Let them look first, then ask the shop to confirm the money.` : "Not paid yet. Do not collect these goods until the shop confirms the payment."}</dd></div>}
      </dl>
      <div className="mt-4 flex flex-wrap items-start gap-3">
        {j.status === "asked" && <><Form action={takeStep.bind(null, j.id, "accept")} button="Accept" busy="One moment" /><Form action={takeStep.bind(null, j.id, "decline")} button="No, thanks" busy="One moment" look="btn-quiet" /></>}
        {j.status === "accepted" && <><Form action={takeStep.bind(null, j.id, "collect")} button="I have collected it" busy="One moment" /><Form action={takeStep.bind(null, j.id, "decline")} button="I cannot do it" busy="One moment" look="btn-quiet" /></>}
        {j.status === "collected" && <Form action={takeStep.bind(null, j.id, "deliver")} button="I have delivered it" busy="One moment" />}
      </div>
    </li>
  );
}
