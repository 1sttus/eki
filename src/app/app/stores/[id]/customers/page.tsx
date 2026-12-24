import Link from "next/link";
import { Notice } from "@/components/ui";
import { asStore } from "@/db/client";
import { moneyIn } from "@/modules/orders/checkout";
import { CUSTOMERS_ON_A_PAGE, listCustomers } from "@/modules/stores/figures";
import { readStore, requireStore } from "@/modules/stores/service";
import { dateIn, Manage, one, pageOf, Pages } from "../manage";

export const metadata = { title: "Customers" };
export default async function Page({ params, searchParams }: { params: Promise<{ id: string }>; searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  const { id } = await params;
  const query = await searchParams;
  await requireStore(id, "customers.view");
  const q = one(query.q), page = pageOf(query.page);
  const { current, rows, total } = await asStore(id, async (tx) => ({ current: await readStore(tx), ...(await listCustomers(tx, q, page)) }));
  return (
    <Manage id={id} title="Customers" active="Customers" aside={total > 0 && <a className="link py-2" href={`/stores/${id}/export/customers`}>Download all as a spreadsheet</a>}>
      {query.removed && <div className="mb-5"><Notice tone="good">Their personal details are removed. Their orders stay in your figures.</Notice></div>}
      <form className="flex max-w-xl gap-2.5" role="search"><input type="search" name="q" defaultValue={q} maxLength={80} aria-label="Find a customer" placeholder="Name, phone or email" className="input min-w-0 flex-1" /><button className="btn-quiet">Find</button></form>
      {rows.length ? (
        <ul className="mt-5 divide-y divide-line border-y border-line">
          {rows.map((c) => (
            <li key={c.id} className="relative flex items-center justify-between gap-5 px-1 py-3.5 hover:bg-sheet">
              <span className="min-w-0"><Link href={`/stores/${id}/customers/${c.id}`} className="block truncate font-medium after:absolute after:inset-0">{c.name}</Link><span className="block truncate text-[15px] text-soft">{c.phone}{c.last && `, last order ${dateIn(current.country, c.last, false)}`}</span></span>
              <span className="shrink-0 text-right"><span className="block font-semibold tabular-nums">{moneyIn(current.country, c.spent, current.store.currency)}</span><span className="block text-[15px] text-soft">{c.orders > 1 ? `Returning, ${c.orders} orders` : c.orders === 1 ? "1 order" : "No finished order"}</span></span>
            </li>
          ))}
        </ul>
      ) : <p className="mt-8 text-lg text-soft">{q ? "Nobody matches that." : "Everyone who orders from you is kept here, with what they bought."}</p>}
      <Pages page={page} total={total} size={CUSTOMERS_ON_A_PAGE} href={(n) => `/stores/${id}/customers?${new URLSearchParams({ ...(q ? { q } : {}), page: String(n) })}`} />
    </Manage>
  );
}
