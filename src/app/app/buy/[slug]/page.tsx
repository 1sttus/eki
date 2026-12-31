import { notFound, redirect } from "next/navigation";
import { appUrl, marketUrl, shopUrl } from "@/lib/shop-url";
import { carry } from "@/modules/accounts/join";
import { getPerson } from "@/modules/accounts/session";
import { readBag } from "@/modules/orders/bag-link";
import { checkoutOptions } from "@/modules/orders/checkout";
import { dayIn, FURTHEST_DAY } from "@/modules/orders/ways";
import { tidyShop } from "@/modules/payments/service";
import { BagProvider } from "@/modules/storefront/bag";
import { reach } from "@/modules/storefront/parts";
import { getOpenShop } from "@/modules/storefront/service";
import { bagItems, DemoNote, Look } from "@/modules/storefront/storefront";
import { CheckoutForm } from "./form";

export const metadata = { title: "Check out", robots: { index: false } };
/** Placing an order. Anyone can look around a shop, and signing in happens here, with the bag kept in the address. */
export default async function Page({ params, searchParams }: { params: Promise<{ slug: string }>; searchParams: Promise<{ bag?: string }> }) {
  const { slug } = await params;
  const { bag: text } = await searchParams;
  const bag = readBag(text);
  const shop = await getOpenShop(slug);
  if (!shop) notFound();
  if (!bag) redirect(shopUrl(shop.slug));
  if (shop.moved) redirect(`/buy/${shop.slug}?bag=${text}`);
  const person = await getPerson();
  if (!person) redirect(`/sign-up${carry(`/buy/${slug}?bag=${text}`)}`);
  await tidyShop(shop.id);
  const options = await checkoutOptions(shop.id);
  const items = bagItems(shop.products, `/buy/${shop.slug}/media/`);
  // Without a way to send goods, a shop can still be booked.
  if (!options.open || (!options.sends && !items.filter((i) => bag[i.id]).every((i) => i.serviceAt))) redirect(shopUrl(shop.slug));
  const { chat, email } = reach(shop);
  return (
    <Look color={shop.profile.color} layout={shop.layout} style={shop.style}>
      <BagProvider shop={{ id: shop.id, name: shop.name, chat, email, decimals: shop.country.currencyDecimals, locale: shop.country.locale, checkout: appUrl(`/buy/${shop.slug}`) }} items={items} start={bag}>
        {shop.demo && <DemoNote />}
        <header className="mx-auto flex w-full max-w-5xl items-center justify-between gap-4 px-4 py-5 md:px-6">
          <a href={shopUrl(shop.slug)} className="min-w-0 truncate font-display text-2xl font-bold tracking-[-0.03em]">{shop.name}</a>
          <a href={shopUrl(shop.slug, "/shop")} className="shrink-0 py-2 font-medium underline underline-offset-4">Keep shopping</a>
        </header>
        <CheckoutForm policies={marketUrl("/policies#customers")} storeId={shop.id} shopName={shop.name} shopHref={shopUrl(shop.slug, "/shop")} buyer={{ name: person.name, email: person.email, phone: person.phone ?? "" }} money={{ currency: shop.currency, decimals: shop.country.currencyDecimals, locale: shop.country.locale }} options={options} place={[...new Set([shop.profile.address, shop.profile.city])].filter(Boolean).join(", ")} days={[dayIn(shop.country.timezone), dayIn(shop.country.timezone, FURTHEST_DAY)]} returns={shop.profile.returns} questions={Object.fromEntries(shop.products.filter((p) => p.questions.length && Object.keys(bag).some((b) => b.startsWith(p.id))).map((p) => [p.id, p.questions]))} />
      </BagProvider>
    </Look>
  );
}
