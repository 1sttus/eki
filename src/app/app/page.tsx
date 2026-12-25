import Link from "next/link";
import { Tile } from "@/components/ui";
import { marketUrl, shopLabel, shopUrl } from "@/lib/shop-url";
import { requirePerson } from "@/modules/accounts/session";
import { listMyOrders } from "@/modules/orders/mine";
import { paymentName, statusName } from "@/modules/orders/workflow";
import { listMyStores, MAX_STORES_PER_PERSON } from "@/modules/stores/service";
import { Shell } from "./shell";

export const metadata = { title: "Your account" };
/** Everyone's first page: what they have bought, and the shops they run if they have any. */
export default async function Page() {
  const person = await requirePerson();
  const [shops, orders] = await Promise.all([listMyStores(person.id), listMyOrders(person.id)]);
  const mayOpen = shops.filter((s) => s.role === "owner" && !s.demo).length < MAX_STORES_PER_PERSON;
  const yours = shops.length > 0 && (
    <section>
      <h2 className="text-3xl">Your shops</h2>
      <ul className="mt-5 space-y-4">
        {shops.map((s) => (
          <li key={s.id}>
            <Link href={s.publishedAt || s.setupStep >= 7 ? `/stores/${s.id}` : `/stores/${s.id}/setup/${s.setupStep}`} className="flex overflow-hidden rounded-lg bg-sheet hover:outline-2 hover:outline-ink">
              <Tile color={s.color} name={s.name} className="w-24 shrink-0 md:w-32" />
              <span className="min-w-0 p-4 md:p-5">
                <span className="block truncate font-display text-2xl font-bold">{s.name || "Unnamed shop"}</span>
                <span className="block truncate text-soft">{s.slug ? shopLabel(s.slug) : "No address yet"}</span>
                <span className="mt-1 block font-medium">{s.suspendedAt ? "Suspended by EKI" : s.publishedAt ? "Open" : "Not open yet"}{s.demo && ", demo shop"}</span>
              </span>
            </Link>
          </li>
        ))}
      </ul>
      {mayOpen && <Link href="/new" className="btn-quiet mt-5">Start another shop</Link>}
    </section>
  );
  return (
    <Shell>
      <h1 className="text-4xl">Hello, {person.name.split(" ")[0]}</h1>
      <div className="mt-9 space-y-14">
        {yours}
        <section>
          <h2 className="text-3xl">Your orders</h2>
          {orders.length ? (
            <ul className="mt-4 divide-y divide-line border-y border-line">
              {orders.map((o) => (
                <li key={o.key} className="relative grid gap-x-6 gap-y-1 px-1 py-4 hover:bg-sheet sm:grid-cols-[1fr_auto]">
                  <span className="min-w-0">
                    {o.slug ? <a href={shopUrl(o.slug, `/order/${o.key}`)} className="font-display text-xl font-semibold after:absolute after:inset-0">{o.shop}</a> : <span className="font-display text-xl font-semibold">{o.shop}</span>}
                    <span className="block truncate">{o.items}</span>
                    <span className="block text-[15px] text-soft">Order {o.number}, {o.placed}</span>
                  </span>
                  <span className="sm:text-right"><span className="block font-semibold tabular-nums">{o.total}</span><span className="block text-[15px] text-soft">{statusName(o)}, {paymentName(o).toLowerCase()}</span></span>
                </li>
              ))}
            </ul>
          ) : <p className="mt-3 text-lg">Nothing yet. What you buy from any shop on EKI shows here.</p>}
          <a href={marketUrl()} className={`${shops.length ? "btn-quiet" : "btn"} mt-6`}>Go shopping</a>
        </section>
        {!shops.length && (
          <section className="rounded-lg bg-sheet p-6">
            <h2 className="text-2xl">Have something to sell?</h2>
            <p className="mt-1.5">Open your own shop with this same account.</p>
            <Link href="/new" className="btn-quiet mt-5">Start a shop</Link>
          </section>
        )}
      </div>
    </Shell>
  );
}
