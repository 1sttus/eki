import Link from "next/link";
import { notFound } from "next/navigation";
import type { ReactNode } from "react";
import { Area, Choose, Form, Input, Tick } from "@/components/form";
import { Notice } from "@/components/ui";
import { asStore } from "@/db/client";
import { marketUrl, shopUrl } from "@/lib/shop-url";
import { askToDeliver, stopAsking } from "@/modules/delivery/actions";
import { latestJob, listOffered } from "@/modules/delivery/people";
import { isActive, jobText, vehicles } from "@/modules/delivery/words";
import { moneyIn } from "@/modules/orders/checkout";
import { lasts } from "@/modules/orders/diary";
import { mayMove } from "@/modules/orders/checkout";
import { readWork } from "@/modules/orders/jobs";
import { Thread } from "@/modules/orders/thread";
import { readOrder } from "@/modules/orders/manage";
import { canDeliver, isOpen, methodFor, needsManager, needsMoney, nextStep, owesRefund, paymentName, statusName, stepName } from "@/modules/orders/workflow";
import { bookedText, changesText, daysText, doneAtName, isJob, isTalk, isTimed } from "@/modules/orders/ways";
import { confirmMoney, declineRefund, moveOrder, notReceived, refundOrder, saveRider, stopOrder } from "@/modules/stores/business-actions";
import { can } from "@/modules/stores/permissions";
import { readStore, requireStore } from "@/modules/stores/service";
import { listTeam } from "@/modules/stores/team";
import { dateIn, Manage, Status } from "../../manage";
import { Rebook, Reply } from "./work";

export const metadata = { title: "Order" };
const happened: Record<string, string> = { placed: "Order placed", sold: "Sold in person", paid: "Payment received", claimed: "Customer says the money is sent", unclaimed: "Payment not found yet", refunded: "Refund made", declined: "Order turned down", moved: "Time changed", walked_in: "Walked in and joined the line", revision: "Customer asked for a change", refund_asked: "Customer asked for a refund", refund_declined: "Refund request refused" };
const refundName = { pending: "on its way", done: "done", failed: "failed", attention: "needs the customer's bank details, which Paystack will ask for" };
const Card = ({ title, children }: { title: string; children: ReactNode }) => <section className="bg-sheet p-5"><h2 className="mb-3 text-xl">{title}</h2>{children}</section>;

export default async function Page({ params }: { params: Promise<{ id: string; order: string }> }) {
  const { id, order: orderId } = await params;
  const { role } = await requireStore(id, "store.view");
  const found = await asStore(id, async (tx) => ({ current: await readStore(tx), team: await listTeam(tx), read: await readOrder(tx, orderId), work: await readWork(tx, orderId), trip: await latestJob(tx, orderId) }));
  if (!found.read) notFound();
  const { trip } = found;
  const { work } = found;
  const { current: { store, country, slug }, team, read: { order: o, lines, events, payments, refunds, requests, goodsOut } } = found;
  const request = requests.find((r) => r.status === "open");
  const isNew = o.status === "new";
  const money = (minor: number) => moneyIn(country, minor, o.currency);
  const edit = can(role, "orders.edit"), contacts = can(role, "orders.contacts"), manager = can(role, "refunds.make");
  const to = nextStep(o);
  const left = o.payment === "paid" ? o.totalMinor - o.refundedMinor : 0;
  const plain = (minor: number) => (minor / 10 ** country.currencyDecimals).toFixed(country.currencyDecimals).replace(/\.0+$/, "");
  const digits = o.phone.replace(/\D/g, "");
  const chat = o.phone.startsWith("+") ? digits : digits.startsWith("0") ? country.dialCode.slice(1) + digits.slice(1) : digits;
  const counter = o.source === "counter";
  const page = !counter && slug && shopUrl(slug, `/order/${o.key}`);
  const hello = encodeURIComponent(`Hello ${o.name.split(" ")[0]}, this is ${store.name} about your order ${o.number}.${page ? ` ${page}` : ""}`);
  const paid = payments.find((p) => p.status === "paid");
  const odd = payments.find((p) => p.status === "review");
  const canStop = edit && isOpen(o.status) && (!needsManager(o) || manager);
  const booked = o.lineAt ? "Today, in the line" : bookedText(o, country.locale);
  const job = isJob(o.style), talk = isTalk(o), timed = isTimed(o.style);
  const waitMoney = (o.method === "transfer" || (job && o.status === "sent")) && o.payment !== "paid" && (isOpen(o.status) || o.status === "expired");
  // A practice shop is never offered real people.
  const people = edit && o.riderBy === "shop" && isOpen(o.status) && !store.demo ? await asStore(id, (tx) => listOffered(tx, found.current.profile.region)) : [];
  const riderForm = <Form action={saveRider.bind(null, id, o.id)} button="Save rider" look="btn-quiet"><Input label="Rider's name" name="name" maxLength={80} initial={o.riderName} /><Input label="Rider's phone" name="phone" type="tel" maxLength={20} initial={o.riderPhone} /></Form>;
  return (
    <Manage id={id} title={`${o.doneAt && !job ? "Booking" : "Order"} ${o.number}`} active="Orders" back={{ href: `/stores/${id}/orders`, text: "Back to orders" }} aside={<Status status={o.status}>{statusName(o)}</Status>}>
      <div className="grid gap-8 xl:grid-cols-[minmax(0,1fr)_21rem]">
        <div className="min-w-0 space-y-8">
          {owesRefund(o) && <Notice tone="bad">This order is closed but the customer has paid. Refund {money(left)}{manager ? " below" : ". Ask an owner or administrator"}, or agree something else with them.</Notice>}
          {odd && <Notice tone="bad">A payment for this order needs checking: {odd.problem.toLowerCase()}. Reference {odd.reference}. Look it up in Paystack before you send anything.</Notice>}
          {o.status === "waiting" && <Notice tone="plain">The customer is on Paystack&apos;s page. Do not prepare this yet. It closes by itself if they do not pay.</Notice>}

          {request && (
            <section className="border-2 border-line p-5">
              <h2 className="text-xl">{contacts ? o.name : "The customer"} asks for a refund</h2>
              {request.reason && <p className="mt-2 whitespace-pre-line break-words">{request.reason}</p>}
              <p className="mt-2 text-soft">{!manager ? "An owner or administrator answers this." : isOpen(o.status) ? "To refund, cancel the order below and choose the amount. To refuse, tell the customer why." : "To refund, use the form below. To refuse, tell the customer why."}</p>
              {manager && <details className="mt-3"><summary className="link cursor-pointer">Refuse this refund</summary><div className="mt-4 max-w-md"><Form action={declineRefund.bind(null, id, o.id)} button="Send answer" busy="Sending" look="btn-quiet"><Area label="Your answer" name="answer" maxLength={300} hint="The customer sees this." /></Form></div></details>}
            </section>
          )}

          {edit && waitMoney && (
            <section className="border-2 border-line p-5">
              <h2 className="text-xl">{o.payment === "claimed" ? `${contacts ? o.name : "The customer"} says they have sent ${money(o.totalMinor)}` : `${o.method === "transfer" ? "Waiting for a transfer of" : "Waiting for payment of"} ${money(o.totalMinor)}`}</h2>
              <p className="mt-1.5 text-soft">Open your bank app and look for it before you confirm. A screenshot is not proof.</p>
              {o.holdUntil && isOpen(o.status) && <p className="mt-1.5 text-soft">{o.doneAt ? <>The booking is held until {dateIn(country, o.holdUntil)}. Then it closes, unless you accept it.</> : <>The goods are held until {dateIn(country, o.holdUntil)}. Then the order closes and they go back in stock, unless you start preparing it.</>}</p>}
              <div className="mt-4 flex flex-wrap items-start gap-3">
                <Form action={confirmMoney.bind(null, id, o.id)} button="The money is in my account" busy="Saving" look="btn" />
                {o.payment === "claimed" && <Form action={notReceived.bind(null, id, o.id)} button="I cannot find it" busy="Saving" look="btn-quiet" />}
              </div>
            </section>
          )}
          {edit && trip?.status === "collected" && o.payment !== "paid" && !waitMoney && isOpen(o.status) && (
            <section className="border-2 border-line p-5">
              <h2 className="text-xl">{trip.riderName} has the goods. {money(o.totalMinor)} is to be paid at the door</h2>
              <p className="mt-1.5 text-soft">They cannot hand the goods over until you confirm. Confirm once the money is with you, or {trip.riderName} tells you they have it.</p>
              <div className="mt-4"><Form action={confirmMoney.bind(null, id, o.id)} button="The customer has paid" busy="Saving" look="btn" /></div>
            </section>
          )}
          {o.doneAt && o.style !== "project" && (
            <section className="bg-mint p-5">
              <p className="text-soft">{o.status === "new" ? "They would like" : "Booked for"}</p>
              <p className="mt-0.5 font-display text-2xl font-bold">{booked || "No day given"}</p>
              <p className="mt-1">{doneAtName[o.doneAt]}{o.minutes ? `, ${lasts(o.minutes)}` : ""}</p>
              {o.arrivedAt && isOpen(o.status) && !o.startedAt && <p className="mt-1 font-semibold">They are here.</p>}
              {o.status === "new" && <p className="mt-3 text-soft">{timed ? "This time is kept for them until you answer." : "Accept if you can do it then. If not, message them and agree another day before you accept."}</p>}
              {edit && mayMove(o) && lines.every((l) => l.productId) && <Rebook storeId={id} orderId={o.id} asked={JSON.stringify(lines.map((l) => ({ product: l.productId, variant: l.variantId, quantity: l.quantity })))} place={o.doneAt ?? "shop"} />}
              {timed && isOpen(o.status) && <p className="mt-1"><Link className="link py-1" href={`/stores/${id}/work`}>See the whole day</Link></p>}
            </section>
          )}
          {!o.doneAt && booked && <Notice tone="plain">Part of this order is a service. They would like it on {booked}.</Notice>}
          {job && o.dueAt && isOpen(o.status) && o.status !== "sent" && <Notice tone={+o.dueAt < Date.now() ? "bad" : "plain"}>{+o.dueAt < Date.now() ? "This was due" : "Deliver this by"} {dateIn(country, o.dueAt)}.</Notice>}
          {edit && to && (
            <section>
              {needsMoney(to, o) ? <p className="text-soft">Confirm the payment before you {to === "sent" ? "send this out" : o.doneAt ? "mark this as done" : "hand this over"}.</p> : <Form action={moveOrder.bind(null, id, o.id, o.status)} button={stepName(to, o)} busy="Saving" look={waitMoney ? "btn-quiet" : "btn"} />}
            </section>
          )}

          {o.brief.length > 0 && contacts && <section><h2 className="mb-2 text-xl">What they told you</h2><dl className="space-y-3 bg-sheet p-5">{o.brief.map((b) => <div key={b.q}><dt className="text-soft">{b.q}</dt><dd className="whitespace-pre-line break-words font-medium">{b.a}</dd></div>)}</dl></section>}
          {talk && contacts && o.status !== "waiting" && (
            <section id="work" className="scroll-mt-20">
              <h2 className="mb-4 text-xl">{job ? "Work and messages" : "Messages and the link"}</h2>
              {o.style === "shoot" && work.some((m) => m.files.some((f) => f.picked)) && <p className="mb-4 font-medium">They have chosen {work.flatMap((m) => m.files).filter((f) => f.picked).length}{o.photos ? ` of ${o.photos}` : ""} pictures to finish.</p>}
              {work.length > 0 && <div className="mb-6"><Thread messages={work} me="shop" names={{ customer: o.name, shop: store.name }} when={(d) => dateIn(country, d)} file={(f, small) => `/stores/${id}/orders/${o.id}/file/${f}${small ? "?small" : ""}`} bubble="bg-sheet" own="bg-mint" muted="text-soft" tools={(f) => f.picked && <span className="absolute right-1.5 top-1.5 bg-market-deep px-2 py-1 text-[13px] font-semibold text-white">Chosen</span>} /></div>}
              {edit && isOpen(o.status) && o.status !== "new" && <Reply storeId={id} orderId={o.id} customer={o.name.split(" ")[0]!} mayDeliver={canDeliver(o) && !needsMoney("sent", o)} again={o.revisionsUsed > 0} shoot={o.style === "shoot"} call={!job} />}
              {!job && o.status === "accepted" && !work.some((m) => m.sender === "shop" && m.link) && <p className="mt-3 font-medium">Send them the link for the call before it starts.</p>}
              {edit && canDeliver(o) && needsMoney("sent", o) && <p className="mt-3 text-soft">Confirm the payment to deliver.</p>}
              {o.status === "sent" && o.payment !== "paid" && <p className="mt-3 text-soft">They see the pictures with a mark across them until you confirm the payment.</p>}
            </section>
          )}

          <section>
            <h2 className="mb-2 text-xl">{job ? "The package" : o.doneAt ? "What they booked" : "What they ordered"}</h2>
            <ul className="divide-y divide-line border-y border-line">
              {lines.map((l) => <li key={l.id} className="flex justify-between gap-4 py-3"><span className="min-w-0 break-words"><strong className="tabular-nums">{l.quantity}</strong> x {l.name}{l.choices && <span className="block text-soft">{l.choices}</span>}</span><span className="tabular-nums">{money(l.priceMinor * l.quantity)}</span></li>)}
            </ul>
            {job && <p className="mt-3">{[o.days && `${daysText(o.days)} to deliver`, o.photos && `${o.photos} finished pictures`, changesText(o.revisions) + (o.revisionsUsed ? `, ${o.revisionsUsed} used` : "")].filter(Boolean).join(". ")}.</p>}
            <dl className="mt-3 space-y-1 tabular-nums [&>div]:flex [&>div]:justify-between">
              <div><dt>{o.doneAt ? "Services" : "Goods"}</dt><dd>{money(o.subtotalMinor)}</dd></div>
              {o.discountMinor > 0 && <div><dt>Discount ({o.discountCode})</dt><dd>-{money(o.discountMinor)}</dd></div>}
              {o.doneAt && o.deliveryMinor > 0 && <div><dt>Coming to them</dt><dd>{money(o.deliveryMinor)}</dd></div>}
              {!o.pickup && !o.doneAt && <div><dt>Delivery</dt><dd>{o.deliveryMinor ? money(o.deliveryMinor) : "Free"}</dd></div>}
              <div className="pt-1 font-display text-xl font-semibold"><dt>Total</dt><dd>{money(o.totalMinor)}</dd></div>
              {o.refundedMinor > 0 && <div><dt>Refunded</dt><dd>-{money(o.refundedMinor)}</dd></div>}
            </dl>
            <p className="mt-4 flex flex-wrap gap-x-5">{contacts && <><Link className="link" href={`/stores/${id}/orders/${o.id}/print`} target="_blank">Print invoice</Link>{o.payment === "paid" && <Link className="link" href={`/stores/${id}/orders/${o.id}/print?as=receipt`} target="_blank">Print receipt</Link>}</>}</p>
          </section>
          {o.note && <section><h2 className="mb-2 text-xl">Note from the customer</h2><p className="whitespace-pre-line break-words">{o.note}</p></section>}
          {o.cancelReason && <section><h2 className="mb-2 text-xl">{o.declined ? "Why it was turned down" : "Why it was cancelled"}</h2><p>{o.cancelReason}{goodsOut && o.status === "cancelled" && " The goods were not put back in stock."}</p></section>}

          {manager && left > 0 && !isOpen(o.status) && (
            <details className="border-t-2 border-line pt-5" open={owesRefund(o) || Boolean(request)}>
              <summary className="link cursor-pointer">Refund this order</summary>
              <div className="mt-4 max-w-md">
                <p className="mb-4">{paid?.provider === "paystack" ? "Paystack sends the money back the way it came. It can take a few days." : "Send the money yourself first, then record it here."}</p>
                <Form action={refundOrder.bind(null, id, o.id)} button={paid?.provider === "paystack" ? "Send refund" : "Record refund"} busy="Saving" look="btn-danger">
                  <Input label={`Amount (${o.currency})`} name="amount" inputMode="decimal" initial={plain(left)} hint={`Up to ${money(left)}.`} />
                  <Input label="Reason (optional)" name="reason" maxLength={300} />
                  {goodsOut && <Tick name="restock" initial={false}>Put the goods back in stock</Tick>}
                </Form>
              </div>
            </details>
          )}
          {canStop && (
            <details className="border-t-2 border-line pt-5">
              <summary className="link cursor-pointer">{isNew ? "Turn down this " : "Cancel this "}{o.doneAt && !job ? "booking" : "order"}</summary>
              <div className="mt-4 max-w-md">
                <Form action={stopOrder.bind(null, id, o.id)} button={`${isNew ? "Turn down" : "Cancel"} ${o.doneAt ? "booking" : "order"}`} busy="Saving" look="btn-danger">
                  <Input label="Why?" name="reason" maxLength={300} hint="The customer sees this." />
                  {left > 0 && <Input label={`Refund now (${o.currency})`} name="amount" inputMode="decimal" initial={plain(left)} hint={paid?.provider === "paystack" ? `They paid ${money(left)}. Use 0 to refund later.` : `They paid ${money(left)}. Send it back yourself first, or use 0 and record it later.`} />}
                  {!o.doneAt && <Tick name="restock" initial>Put the goods back in stock</Tick>}
                </Form>
              </div>
            </details>
          )}
          {edit && isOpen(o.status) && !canStop && <p className="text-soft">Work has started or money has come in, so only an owner or administrator can cancel this.</p>}
        </div>

        <div className="space-y-5">
          <Card title={counter ? "Customer" : o.riderBy === "customer" ? "Sending a rider" : o.doneAt ? "Customer" : o.pickup ? "Collecting" : "Delivering"}>
            {contacts ? (
              <>
                <p className="break-words font-medium">{o.name}</p>
                {!o.pickup && <p className="whitespace-pre-line break-words">{o.address}</p>}
                {!o.pickup && <p>{o.area}</p>}
                {o.phone && <p className="mt-3">{o.phone}</p>}
                {o.email && <p className="break-all">{o.email}</p>}
                {digits && <p className="mt-3 flex flex-wrap gap-x-5"><a className="link py-1" href={`https://wa.me/${chat}?text=${hello}`} target="_blank" rel="noreferrer">WhatsApp</a><a className="link py-1" href={`tel:${o.phone.replace(/[^\d+]/g, "")}`}>Call</a>{o.email && <a className="link py-1" href={`mailto:${o.email}?subject=${encodeURIComponent(`Your order ${o.number}`)}`}>Email</a>}</p>}
                {o.customerId && can(role, "customers.view") && <p className="mt-1"><Link className="link py-1" href={`/stores/${id}/customers/${o.customerId}`}>Their other orders</Link></p>}
              </>
            ) : <p>{counter ? "Sold in person." : o.riderBy === "customer" ? "The customer sends a rider." : o.doneAt ? doneAtName[o.doneAt] : o.pickup ? "The customer collects it." : o.area}</p>}
          </Card>
          {o.riderBy && (o.riderName || (isOpen(o.status) && contacts)) && (
            <Card title="Delivery person">
              {trip && trip.status !== "withdrawn" && <p className="mb-3 bg-white p-3 leading-snug">{jobText(trip)}{trip.riderPlate && ` Number plate ${trip.riderPlate}.`}</p>}
              {o.riderName && <p><span className="block break-words font-medium">{o.riderName}</span><a className="link py-1" href={`tel:${o.riderPhone.replace(/[^\d+]/g, "")}`}>{o.riderPhone}</a></p>}
              {o.riderBy === "customer" ? <p className="mt-1 text-soft">{o.riderName ? "Booked by the customer. Check the name before you hand the order over." : "The customer books the rider, and their details show here once they add them."}</p>
                : edit && isOpen(o.status) && (trip && isActive(trip.status) ? trip.status !== "collected" && <Form action={stopAsking.bind(null, id, o.id)} button="Take this request back" look="btn-quiet" className="mt-3" />
                : <>
                    {!o.riderName && <p className="mb-4 text-soft">You book the delivery and pay for it. Your customer sees who is coming on their order page.</p>}
                    {people.length > 0 && <details className="mt-2" open={!o.riderName}><summary className="link cursor-pointer">Ask someone on èki</summary><div className="mt-3"><Form key={trip?.id ?? "first"} action={askToDeliver.bind(null, id, o.id)} button="Ask them" busy="Asking"><Choose label="Who?" name="courier" options={[["", "Choose someone"], ...people.map((p) => [p.id, `${p.name}, ${vehicles[p.vehicle].toLowerCase()}. ${p.areas}`] as const)]} /><Input label={`What you will pay them (${o.currency})`} name="fee" inputMode="decimal" initial={o.deliveryMinor ? plain(o.deliveryMinor) : ""} hint="You pay them yourself. èki does not hold this money." /><Input label="Note for them (optional)" name="note" maxLength={300} /></Form></div></details>}
                    <details className="mt-3" open={!o.riderName && !people.length}><summary className="link cursor-pointer">{o.riderName ? "Change to someone else" : "Use your own rider"}</summary><div className="mt-3">{riderForm}</div></details>
                  </>)}
            </Card>
          )}
          <Card title="Payment">
            {!o.doneAt && !counter && isOpen(o.status) && o.payment !== "paid" && o.totalMinor > 0 && <p className="mb-3 bg-mint p-3 leading-snug"><strong>Not paid yet.</strong> Get paid before you or a rider hand these goods over. See the money in your account first. <a className="link whitespace-nowrap" href={marketUrl("/policies#sellers")} target="_blank">èki policies</a></p>}
            <p className="font-medium">{paymentName(o)}</p>
            <p className="text-soft">{o.totalMinor === 0 ? "Nothing to pay" : methodFor(o)}</p>
            {paid && <p className="mt-2 break-all text-[15px] text-soft">{paid.paidAt && dateIn(country, paid.paidAt)}{paid.feeMinor ? `. Paystack's fee was ${money(paid.feeMinor)}` : ""}{paid.provider === "paystack" ? `. Reference ${paid.reference}` : ""}</p>}
            {refunds.map((r) => <p key={r.id} className="mt-2 text-[15px]">Refund of {money(r.amountMinor)}, {refundName[r.status]}</p>)}
          </Card>
          <Card title="History">
            <ol className="space-y-2.5">{events.map((e) => { const by = team.find((m) => m.user_id === e.actorId)?.name; return <li key={e.id}><span className="block font-medium leading-snug">{happened[e.what] ?? statusName({ ...o, declined: false, status: e.what as never })}</span><span className="block text-[15px] text-soft">{dateIn(country, e.at)}{by && `, ${by}`}</span></li>; })}</ol>
          </Card>
        </div>
      </div>
    </Manage>
  );
}
