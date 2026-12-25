import Link from "next/link";
import { notFound } from "next/navigation";
import { PrintButton } from "@/components/print";
import { Notice } from "@/components/ui";
import { asStore } from "@/db/client";
import { shopUrl } from "@/lib/shop-url";
import { readOrder } from "@/modules/orders/manage";
import { Receipt } from "@/modules/orders/receipt";
import { can } from "@/modules/stores/permissions";
import { readStore, requireStore } from "@/modules/stores/service";

export const metadata = { title: "Print" };
export default async function Page({ params, searchParams }: { params: Promise<{ id: string; order: string }>; searchParams: Promise<{ as?: string; sold?: string }> }) {
  const { id, order: orderId } = await params;
  const { role } = await requireStore(id, "orders.contacts");
  const { current, read } = await asStore(id, async (tx) => ({ current: await readStore(tx), read: await readOrder(tx, orderId) }));
  if (!read) notFound();
  const { order: o, lines } = read;
  const { store, profile, country, slug } = current;
  const { as, sold } = await searchParams;
  const receipt = as === "receipt";
  if (receipt && o.payment !== "paid") notFound();
  // The customer's copy opens only while the shop does.
  const link = receipt && slug && store.publishedAt && !store.suspendedAt ? shopUrl(slug, `/order/${o.key}/receipt`) : null;
  const digits = o.phone.replace(/\D/g, "");
  const chat = o.phone.startsWith("+") ? digits : digits.startsWith("0") ? country.dialCode.slice(1) + digits.slice(1) : digits;
  const base = `/stores/${id}/orders`;
  return (
    <Receipt
      kind={receipt ? "Receipt" : "Invoice"} order={o} lines={lines} country={country} link={link}
      shop={{ name: store.name, demo: store.demo, phone: profile.phone, email: profile.email, address: profile.address, city: profile.city, region: profile.region, logo: profile.logoId && `/stores/${id}/media/${profile.logoId}` }}
      tools={
        <div className="mb-8 space-y-4 print:hidden">
          {sold && <Notice tone="good">Sale saved. Print the receipt, or send it.</Notice>}
          <div className="flex flex-wrap items-center gap-3">
            <PrintButton />
            {link && <a className="btn-quiet" target="_blank" rel="noreferrer" href={`https://wa.me/${chat}?text=${encodeURIComponent(`Your receipt from ${store.name}: ${link}`)}`}>Send on WhatsApp</a>}
          </div>
          <p className="flex flex-wrap gap-x-6"><Link className="link py-1" href={`${base}/${o.id}`}>Open the order</Link>{o.source === "counter" && can(role, "orders.edit") && <Link className="link py-1" href={`${base}/new`}>Record another sale</Link>}</p>
        </div>
      }
    />
  );
}
