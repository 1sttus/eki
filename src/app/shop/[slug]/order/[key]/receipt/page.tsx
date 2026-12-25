import { notFound, redirect } from "next/navigation";
import { PrintButton } from "@/components/print";
import { shopBase, shopUrl } from "@/lib/shop-url";
import { orderForCustomer, shopOfOrder } from "@/modules/orders/checkout";
import { Receipt } from "@/modules/orders/receipt";

export const metadata = { title: "Receipt", robots: { index: false }, referrer: "no-referrer" as const };
/** The customer's receipt. The key in the address is what lets them in, as on the order page. */
export default async function Page({ params }: { params: Promise<{ slug: string; key: string }> }) {
  const { slug, key } = await params;
  const storeId = /^[\w-]{32}$/.test(key) ? await shopOfOrder(key) : null;
  const found = storeId && (await orderForCustomer(storeId, key));
  if (!found || found.order.payment !== "paid") notFound();
  const { order, lines, shop } = found;
  if (shop.slug !== slug) redirect(shopUrl(shop.slug, `/order/${key}/receipt`));
  const base = await shopBase();
  const { logoId, ...profile } = shop.profile;
  return (
    <Receipt
      kind="Receipt" order={order} lines={lines} country={shop.country} link={shopUrl(shop.slug, `/order/${key}/receipt`)}
      shop={{ ...profile, name: shop.store.name, demo: shop.store.demo, logo: logoId && `${base}/media/${logoId}` }}
      tools={<div className="mb-8 flex flex-wrap items-center gap-3 print:hidden"><PrintButton /><a href={order.source === "counter" ? base || "/" : `${base}/order/${key}`} className="btn-quiet">{order.source === "counter" ? "Visit the shop" : "Back to your order"}</a></div>}
    />
  );
}
