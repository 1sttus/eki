import { notFound } from "next/navigation";
import { dayName, formatDate } from "@/components/ui";
import { shopLabel, shopUrl } from "@/lib/shop-url";
import { requireAdmin } from "@/modules/accounts/session";
import { activity, storeDetail } from "@/modules/administration/service";
import { placeOf } from "@/modules/marketplace/listing";
import { ActivityTable, place, status } from "../../parts";
import { MarketForms } from "./market";
import { SuspendForm } from "./suspend";

export default async function Page({ params }: { params: Promise<{ id: string }> }) {
  await requireAdmin();
  const { id } = await params;
  const shop = /^[0-9a-f-]{36}$/.test(id) ? await storeDetail(id) : null;
  if (!shop) notFound();
  const facts: [string, string][] = [
    ["Status", status(shop) + (shop.suspendedReason ? `. ${shop.suspendedReason}` : "")],
    ["Market", [place(shop), shop.listing?.paidUntil && `Paid until ${dayName(shop.listing.paidUntil)}`, shop.listing?.reason].filter(Boolean).join(". ")],
    ["Owner", `${shop.owner}, ${shop.ownerEmail}`],
    ["Contact", [shop.phone, shop.email].filter(Boolean).join(", ") || "None given"],
    ["Place", [shop.city, shop.region].filter(Boolean).join(", ") || "None given"],
    ["Products", String(shop.products)],
    ["Team members", String(shop.members)],
    ["Started", formatDate(shop.createdAt)],
  ];
  return (
    <>
      <h1 className="text-4xl">{shop.name || "Unnamed shop"}</h1>
      {shop.slug && <a className="link mt-2 inline-block" href={shopUrl(shop.slug)}>{shopLabel(shop.slug)}</a>}
      <dl className="my-8 grid max-w-2xl grid-cols-[9rem_1fr] gap-y-2">{facts.map(([k, v]) => <div key={k} className="contents"><dt className="text-soft">{k}</dt><dd className="break-words">{v}</dd></div>)}</dl>
      <h2 className="mb-4 text-2xl">The èki market</h2>
      {shop.publishedAt ? <MarketForms id={shop.id} listed={placeOf(shop.listing) === "listed"} until={shop.listing?.paidUntil ?? ""} note={shop.listing?.approved ? shop.listing.paymentNote : ""} /> : <p className="text-soft">This shop is not open yet, so it cannot join the market.</p>}
      <h2 className="mb-4 mt-12 text-2xl">Suspension</h2>
      <SuspendForm id={shop.id} suspended={Boolean(shop.suspendedAt)} />
      <h2 className="mb-4 mt-12 text-2xl">Activity</h2>
      <ActivityTable rows={await activity(id)} shops={false} />
    </>
  );
}
