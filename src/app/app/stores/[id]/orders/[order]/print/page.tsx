import { notFound } from "next/navigation";
import { asStore } from "@/db/client";
import { moneyIn } from "@/modules/orders/checkout";
import { readOrder } from "@/modules/orders/manage";
import { methodName, paymentName } from "@/modules/orders/workflow";
import { readStore, requireStore } from "@/modules/stores/service";
import { dateIn } from "../../../manage";
import { PrintButton } from "./button";

export const metadata = { title: "Print" };
export default async function Page({ params, searchParams }: { params: Promise<{ id: string; order: string }>; searchParams: Promise<{ as?: string }> }) {
  const { id, order: orderId } = await params;
  await requireStore(id, "orders.contacts");
  const { current, read } = await asStore(id, async (tx) => ({ current: await readStore(tx), read: await readOrder(tx, orderId) }));
  if (!read) notFound();
  const { order: o, lines, payments } = read;
  const { store, profile, country } = current;
  const receipt = (await searchParams).as === "receipt";
  if (receipt && o.payment !== "paid") notFound();
  const money = (minor: number) => moneyIn(country, minor, o.currency);
  const paid = payments.find((p) => p.status === "paid");
  const cell = "py-2.5 pr-4 text-left align-top";
  return (
    <main className="mx-auto max-w-2xl px-6 py-10 print:p-0">
      <PrintButton />
      <header className="flex items-start justify-between gap-6">
        <div>{profile.logoId && <img src={`/stores/${id}/media/${profile.logoId}`} alt="" className="mb-3 h-14 w-auto" />}<p className="font-display text-2xl font-semibold">{store.name}</p><p className="whitespace-pre-line text-soft">{[profile.address, [profile.city, profile.region].filter(Boolean).join(", "), profile.phone, profile.email].filter(Boolean).join("\n")}</p></div>
        <div className="text-right"><h1 className="text-3xl">{receipt ? "Receipt" : "Invoice"}</h1><p>Number {o.number}</p><p>{dateIn(country, receipt && o.paidAt ? o.paidAt : o.placedAt, false)}</p></div>
      </header>
      <section className="mt-8"><p className="text-soft">{receipt ? "Received from" : "For"}</p><p className="font-medium">{o.name}</p><p className="whitespace-pre-line">{[o.address, o.area, o.phone].filter(Boolean).join("\n")}</p></section>
      <table className="mt-8 w-full tabular-nums">
        <thead className="border-b-2 border-ink"><tr><th className={cell}>Item</th><th className={cell}>Price</th><th className={cell}>Number</th><th className="py-2.5 text-right">Amount</th></tr></thead>
        <tbody className="divide-y divide-line">{lines.map((l) => <tr key={l.id}><td className={cell}>{l.name}{l.choices && `, ${l.choices}`}</td><td className={cell}>{money(l.priceMinor)}</td><td className={cell}>{l.quantity}</td><td className="py-2.5 text-right align-top">{money(l.priceMinor * l.quantity)}</td></tr>)}</tbody>
      </table>
      <dl className="ml-auto mt-4 max-w-xs space-y-1 tabular-nums [&>div]:flex [&>div]:justify-between">
        {o.discountMinor > 0 && <div><dt>Discount</dt><dd>-{money(o.discountMinor)}</dd></div>}
        <div><dt>Delivery</dt><dd>{money(o.deliveryMinor)}</dd></div>
        <div className="border-t-2 border-ink pt-2 text-xl font-semibold"><dt>Total</dt><dd>{money(o.totalMinor)}</dd></div>
        {o.refundedMinor > 0 && <div><dt>Refunded</dt><dd>-{money(o.refundedMinor)}</dd></div>}
      </dl>
      <p className="mt-8">{paymentName(o)}{o.payment === "paid" && paid ? `. ${methodName[o.method]}${paid.paidAt ? `, ${dateIn(country, paid.paidAt)}` : ""}` : ""}</p>
    </main>
  );
}
