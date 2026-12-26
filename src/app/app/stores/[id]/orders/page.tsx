import Link from "next/link";
import { asStore } from "@/db/client";
import { moneyIn } from "@/modules/orders/checkout";
import { filters, listOrders, ORDERS_ON_A_PAGE, type Filter } from "@/modules/orders/manage";
import { owesRefund, paymentName, statusName } from "@/modules/orders/workflow";
import { tidyShop } from "@/modules/payments/service";
import { bookedText } from "@/modules/orders/ways";
import { can } from "@/modules/stores/permissions";
import { readStore, requireStore } from "@/modules/stores/service";
import { dateIn, Manage, one, pageOf, Pages, Status } from "../manage";

export const metadata = { title: "Orders" };
export default async function Page({ params, searchParams }: { params: Promise<{ id: string }>; searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  const { id } = await params;
  const query = await searchParams;
  const { role } = await requireStore(id, "store.view");
  await tidyShop(id);
  const contacts = can(role, "orders.contacts");
  const q = one(query.q);
  const show = (Object.keys(filters) as Filter[]).find((f) => f === query.show) ?? (q ? "all" : "open");
  const page = pageOf(query.page);
  const { country, rows, total } = await asStore(id, async (tx) => ({ country: (await readStore(tx)).country, ...(await listOrders(tx, show, q, page, contacts)) }));
  const base = `/stores/${id}/orders`;
  const link = (o: { show?: string; page?: number }) => `${base}?${new URLSearchParams({ show: o.show ?? show, ...(q ? { q } : {}), ...(o.page ? { page: String(o.page) } : {}) })}`;
  return (
    <Manage id={id} title="Orders" active="Orders" aside={<span className="flex flex-wrap items-center gap-x-6 gap-y-2">{can(role, "customers.view") && <a className="link py-2" href={`/stores/${id}/export/orders`}>Download all as a spreadsheet</a>}{can(role, "orders.edit") && <Link className="btn" href={`${base}/new`}>New receipt</Link>}</span>}>
      <form className="flex max-w-xl gap-2.5" role="search">
        <input type="search" name="q" defaultValue={q} maxLength={80} aria-label="Find an order" placeholder={contacts ? "Order number, name or phone" : "Order number"} className="input min-w-0 flex-1" />
        <button className="btn-quiet">Find</button>
      </form>
      <nav aria-label="Which orders"><ul className="-mx-5 mt-4 flex gap-1 overflow-x-auto px-5 [scrollbar-width:none]">
        {Object.entries(filters).map(([key, text]) => <li key={key}><Link href={link({ show: key })} aria-current={key === show ? "page" : undefined} className="block whitespace-nowrap px-4 py-2.5 font-medium hover:bg-sheet aria-[current=page]:bg-sheet aria-[current=page]:font-semibold">{text}</Link></li>)}
      </ul></nav>
      {rows.length ? (
        <ul className="mt-4 divide-y divide-line border-y border-line">
          {rows.map((o) => (
            <li key={o.id} className="relative grid grid-cols-[1fr_auto] items-center gap-x-5 gap-y-1 px-1 py-4 hover:bg-sheet sm:grid-cols-[5.5rem_1fr_9rem_10rem] sm:px-3">
              <Link href={`${base}/${o.id}`} className="font-display text-lg font-semibold tabular-nums after:absolute after:inset-0">{o.number}</Link>
              <span className="min-w-0 max-sm:order-3"><span className="block truncate font-medium">{contacts ? o.name : "Customer"}</span><span className="block truncate text-[15px] text-soft">{dateIn(country, o.placedAt)}, {o.source === "counter" ? "sold in person" : o.riderBy === "customer" ? "own rider" : o.doneAt ? `booking${o.bookedFor ? ` for ${bookedText(o, country.locale)}` : ""}` : o.pickup ? "collecting" : o.area}</span></span>
              <span className="text-right sm:text-left"><span className="block font-semibold tabular-nums">{moneyIn(country, o.totalMinor, o.currency)}</span><span className={`block text-[15px] ${o.asked || o.payment === "claimed" || owesRefund(o) ? "font-semibold text-red" : "text-soft"}`}>{o.asked ? "Asks for a refund" : owesRefund(o) ? "Refund this" : paymentName(o)}</span></span>
              <span className="max-sm:order-4 sm:text-right"><Status status={o.status}>{statusName(o)}</Status></span>
            </li>
          ))}
        </ul>
      ) : <p className="mt-8 text-lg text-soft">{q ? "No order matches that." : show === "open" ? "Nothing to do right now. New orders appear here." : "No orders here yet."}</p>}
      <Pages page={page} total={total} size={ORDERS_ON_A_PAGE} href={(n) => link({ page: n })} />
    </Manage>
  );
}
