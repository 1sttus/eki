import { notFound, permanentRedirect, redirect } from "next/navigation";
import { env } from "@/lib/env";
import { urlFor } from "@/lib/hosts";
import { checkoutOptions } from "@/modules/orders/checkout";
import { tidyShop } from "@/modules/payments/service";
import { BagProvider } from "@/modules/storefront/bag";
import { reach } from "@/modules/storefront/parts";
import { getOpenShop } from "@/modules/storefront/service";
import { bagItems, Look } from "@/modules/storefront/storefront";
import { CheckoutForm } from "./form";

export const metadata = { title: "Check out", robots: { index: false } };
export default async function Page({ params }: { params: Promise<{ slug: string }> }) {
  const shop = await getOpenShop((await params).slug);
  if (!shop) notFound();
  if (shop.moved) permanentRedirect(urlFor(env.baseDomain, shop.slug, "/checkout"));
  await tidyShop(shop.id);
  const options = await checkoutOptions(shop.id);
  if (!options.open) redirect("/");
  const { chat, email } = reach(shop);
  return (
    <Look color={shop.profile.color} template={shop.template}>
      <BagProvider shop={{ id: shop.id, name: shop.name, chat, email, decimals: shop.country.currencyDecimals, locale: shop.country.locale, checkout: "/checkout" }} items={bagItems(shop.products, "/media/")}>
        <header className="mx-auto flex w-full max-w-5xl items-center justify-between gap-4 px-4 py-5 md:px-6">
          <a href="/" className="min-w-0 truncate font-display text-2xl font-bold tracking-[-0.03em]">{shop.name}</a>
          <a href="/shop" className="shrink-0 py-2 font-medium underline underline-offset-4">Keep shopping</a>
        </header>
        <CheckoutForm storeId={shop.id} shopName={shop.name} money={{ currency: shop.currency, decimals: shop.country.currencyDecimals, locale: shop.country.locale }} options={options} returns={shop.profile.returns} />
      </BagProvider>
    </Look>
  );
}
