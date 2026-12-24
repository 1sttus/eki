import { desc, eq } from "drizzle-orm";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Area, Form, Input } from "@/components/form";
import { asStore } from "@/db/client";
import { customers, orders } from "@/db/schema";
import { moneyIn } from "@/modules/orders/checkout";
import { paymentName, statusName } from "@/modules/orders/workflow";
import { forgetCustomer, saveCustomer } from "@/modules/stores/business-actions";
import { can } from "@/modules/stores/permissions";
import { readStore, requireStore } from "@/modules/stores/service";
import { dateIn, Manage, Status } from "../../manage";

export const metadata = { title: "Customer" };
export default async function Page({ params }: { params: Promise<{ id: string; customer: string }> }) {
  const { id, customer } = await params;
  const { role } = await requireStore(id, "customers.view");
  if (!/^[0-9a-f-]{36}$/i.test(customer)) notFound();
  const { current, person, theirs } = await asStore(id, async (tx) => ({
    current: await readStore(tx), person: (await tx.select().from(customers).where(eq(customers.id, customer)))[0],
    theirs: await tx.select().from(orders).where(eq(orders.customerId, customer)).orderBy(desc(orders.placedAt)).limit(100),
  }));
  if (!person) notFound();
  const { country, store } = current;
  const spent = theirs.reduce((n, o) => n + (o.payment === "paid" ? o.totalMinor - o.refundedMinor : 0), 0);
  const digits = person.phone.replace(/\D/g, "");
  const chat = person.phone.startsWith("+") ? digits : digits.startsWith("0") ? country.dialCode.slice(1) + digits.slice(1) : digits;
  return (
    <Manage id={id} title={person.name} active="Customers" back={{ href: `/stores/${id}/customers`, text: "Back to customers" }}>
      <p className="-mt-3 text-lg text-soft">Has spent {moneyIn(country, spent, store.currency)}. First seen {dateIn(country, person.createdAt, false)}.</p>
      {(digits || person.email) && <p className="mt-2 flex flex-wrap gap-x-5">{digits && <><span>{person.phone}</span><a className="link" href={`https://wa.me/${chat}`} target="_blank" rel="noreferrer">WhatsApp</a><a className="link" href={`tel:${person.phone.replace(/[^\d+]/g, "")}`}>Call</a></>}{person.email && <a className="link break-all" href={`mailto:${person.email}`}>{person.email}</a>}</p>}
      <div className="mt-8 grid gap-10 xl:grid-cols-[minmax(0,1fr)_22rem]">
        <section>
          <h2 className="mb-3 text-2xl">Orders</h2>
          <ul className="divide-y divide-line border-y border-line">{theirs.map((o) => <li key={o.id} className="relative flex items-center justify-between gap-4 px-1 py-3 hover:bg-sheet"><span><Link href={`/stores/${id}/orders/${o.id}`} className="block font-medium tabular-nums after:absolute after:inset-0">{o.number}</Link><span className="block text-[15px] text-soft">{dateIn(country, o.placedAt, false)}, {moneyIn(country, o.totalMinor, o.currency)}, {paymentName(o).toLowerCase()}</span></span><Status status={o.status}>{statusName(o)}</Status></li>)}</ul>
        </section>
        <section>
          <h2 className="mb-3 text-2xl">Details</h2>
          <Form action={saveCustomer.bind(null, id, person.id)} button="Save details">
            <Input label="Name" name="name" initial={person.name} maxLength={80} />
            <Input label="Email" name="email" type="email" initial={person.email} />
            <Area label="Your notes" name="note" initial={person.note} maxLength={1000} hint="Only your team sees these." />
          </Form>
          {can(role, "store.edit") && <details className="mt-8 border-t-2 border-line pt-5"><summary className="link cursor-pointer">Remove their personal details</summary><p className="my-4">Use this when a customer asks to be forgotten. Their name, phone, email, addresses and notes go from here and from their orders. This cannot be undone.</p><Form action={forgetCustomer.bind(null, id, person.id)} button="Remove details" busy="Removing" look="btn-danger" /></details>}
        </section>
      </div>
    </Manage>
  );
}
