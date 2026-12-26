import { bookedText } from "./ways";
import type { ReactNode } from "react";
import QRCode from "qrcode";
import type { orderLines, orders } from "@/db/schema";
import { moneyIn, type Shop } from "./checkout";
import { methodName, paymentName } from "./workflow";

interface Props {
  kind: "Receipt" | "Invoice";
  order: typeof orders.$inferSelect;
  lines: (typeof orderLines.$inferSelect)[];
  shop: { name: string; demo: boolean; phone: string; email: string; address: string; city: string; region: string; logo: string | null };
  country: Shop["country"];
  /** The customer's own copy online. Its code is printed at the foot. */
  link: string | null;
  tools?: ReactNode;
}

/** A receipt or invoice, the same for the shop and for the customer. */
export async function Receipt({ kind, order: o, lines, shop, country, link, tools }: Props) {
  const money = (minor: number) => moneyIn(country, minor, o.currency);
  const date = kind === "Receipt" && o.paidAt ? o.paidAt : o.placedAt;
  const when = new Intl.DateTimeFormat(country.locale, { day: "numeric", month: "long", year: "numeric", hour: "2-digit", minute: "2-digit", timeZone: country.timezone }).format(date);
  const code = link && (await QRCode.toString(link, { type: "svg", margin: 0, errorCorrectionLevel: "L" }));
  const cell = "py-2.5 pr-4 text-left align-top";
  const lead = [shop.address, [...new Set([shop.city, shop.region])].filter(Boolean).join(", "), shop.phone, shop.email].filter(Boolean).join("\n");
  const person = [o.address, o.pickup ? "" : o.area, o.phone, o.doneAt ? bookedText(o, country.locale) : ""].filter(Boolean).join("\n");
  return (
    <main className="mx-auto max-w-2xl px-6 py-10 print:p-0">
      {tools}
      {shop.demo && <p className="mb-6 border-2 border-ink px-4 py-2 font-semibold">Demo shop. This {kind.toLowerCase()} is for practice and is not proof of any payment.</p>}
      <header className="flex items-start justify-between gap-6">
        <div className="min-w-0">{shop.logo && <img src={shop.logo} alt="" className="mb-3 h-14 w-auto" />}<p className="break-words font-display text-2xl font-semibold">{shop.name}</p><p className="whitespace-pre-line break-words text-soft">{lead}</p></div>
        <div className="shrink-0 text-right"><h1 className="text-3xl">{kind}</h1><p>Number {o.number}</p><p className="max-w-40">{when}</p></div>
      </header>
      {(o.name || person) && <section className="mt-8"><p className="text-soft">{kind === "Receipt" ? "Received from" : "For"}</p><p className="break-words font-medium">{o.name}</p><p className="whitespace-pre-line break-words">{person}</p></section>}
      <table className="mt-8 w-full tabular-nums">
        <thead className="border-b-2 border-ink"><tr><th className={cell}>Item</th><th className={cell}>Price</th><th className={cell}>Number</th><th className="py-2.5 text-right">Amount</th></tr></thead>
        <tbody className="divide-y divide-line">{lines.map((l) => <tr key={l.id}><td className={cell}>{l.name}{l.choices && `, ${l.choices}`}</td><td className={cell}>{money(l.priceMinor)}</td><td className={cell}>{l.quantity}</td><td className="py-2.5 text-right align-top">{money(l.priceMinor * l.quantity)}</td></tr>)}</tbody>
      </table>
      <dl className="ml-auto mt-4 max-w-xs space-y-1 tabular-nums [&>div]:flex [&>div]:justify-between">
        {o.discountMinor > 0 && <div><dt>Discount</dt><dd>-{money(o.discountMinor)}</dd></div>}
        {!o.pickup && !o.doneAt && <div><dt>Delivery</dt><dd>{money(o.deliveryMinor)}</dd></div>}
        <div className="border-t-2 border-ink pt-2 text-xl font-semibold"><dt>Total</dt><dd>{money(o.totalMinor)}</dd></div>
        {o.refundedMinor > 0 && <div><dt>Refunded</dt><dd>-{money(o.refundedMinor)}</dd></div>}
      </dl>
      <footer className="mt-10 flex items-end justify-between gap-6 border-t border-line pt-6">
        <div><p className="font-medium">{paymentName(o)}{o.payment === "paid" && `. ${o.doneAt && o.method === "delivery" ? "Paid in person" : methodName[o.method]}`}</p><p className="mt-1 text-soft">Thank you for shopping with {shop.name}.</p></div>
        {code && <div className="shrink-0 text-center"><div className="mx-auto h-24 w-24 [&_svg]:h-full [&_svg]:w-full" role="img" aria-label="Code that opens this receipt online" dangerouslySetInnerHTML={{ __html: code }} /><p className="mt-1.5 text-sm text-soft">Scan for your copy</p></div>}
      </footer>
    </main>
  );
}
