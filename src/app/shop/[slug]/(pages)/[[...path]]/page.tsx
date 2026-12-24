import type { Metadata } from "next";
import { headers } from "next/headers";
import { notFound, permanentRedirect } from "next/navigation";
import { after } from "next/server";
import { env } from "@/lib/env";
import { urlFor } from "@/lib/hosts";
import { checkoutOptions } from "@/modules/orders/checkout";
import { tidyShop } from "@/modules/payments/service";
import { productPath, range, type View } from "@/modules/storefront/parts";
import { getOpenShop, publicPhotos, readView, type OpenShop, type Query } from "@/modules/storefront/service";
import { Storefront } from "@/modules/storefront/storefront";

type Props = { params: Promise<{ slug: string; path?: string[] }>; searchParams: Promise<Query> };
const load = async ({ params, searchParams }: Props) => {
  const { slug, path = [] } = await params;
  const shop = await getOpenShop(slug);
  if (!shop) return null;
  const view = await readView(path, await searchParams, shop.products, (id) => publicPhotos(shop.id, id));
  return { shop, view, path };
};
const pathOf = (view: View) => (view.kind === "home" ? "/" : view.kind === "product" ? productPath(view.product) : view.section ? `/shop?section=${encodeURIComponent(view.section)}` : "/shop");

export async function generateMetadata(props: Props): Promise<Metadata> {
  const found = await load(props);
  if (!found?.view) return { title: "No shop here yet", robots: { index: false } };
  const { shop, view } = found;
  const about = shop.profile.seoDescription || shop.profile.headline || shop.profile.description.slice(0, 160) || `Shop online at ${shop.name}`;
  const title = view.kind === "product" ? `${view.product.name} | ${shop.name}` : view.kind === "list" ? `${view.section || "Shop all"} | ${shop.name}` : shop.profile.seoTitle || shop.name;
  const description = (view.kind === "product" && view.product.description.slice(0, 160)) || about;
  const image = view.kind === "product" ? view.product.imageId : (shop.profile.coverId ?? shop.products.find((p) => p.imageId)?.imageId);
  return {
    title: { absolute: title }, description,
    alternates: { canonical: urlFor(env.baseDomain, shop.slug, pathOf(view)) },
    ...(view.kind === "list" && view.q ? { robots: { index: false } } : {}),
    openGraph: { title, description, ...(image ? { images: [urlFor(env.baseDomain, shop.slug, `/media/${image}`)] } : {}) },
  };
}

/** Tells search engines the price and whether it is in stock, so both can show in results. */
function facts(shop: OpenShop, view: Extract<View, { kind: "product" }>) {
  const { product: p, photos } = view;
  const decimals = shop.country.currencyDecimals;
  return JSON.stringify({
    "@context": "https://schema.org", "@type": "Product", name: p.name, description: p.description || undefined,
    image: photos.map((id) => urlFor(env.baseDomain, shop.slug, `/media/${id}`)),
    offers: { "@type": "Offer", price: (range(p)[0] / 10 ** decimals).toFixed(decimals), priceCurrency: p.currency, availability: `https://schema.org/${p.stock === 0 ? "OutOfStock" : "InStock"}`, url: urlFor(env.baseDomain, shop.slug, productPath(p)) },
  }).replace(/</g, "\\u003c");
}

export default async function Page(props: Props) {
  const found = await load(props);
  if (!found) notFound();
  const { shop, view, path } = found;
  if (shop.moved) permanentRedirect(urlFor(env.baseDomain, shop.slug, path.length ? `/${path.map(encodeURIComponent).join("/")}` : "/"));
  if (!view) notFound();
  after(() => tidyShop(shop.id));
  return (
    <>
      {view.kind === "product" && <script type="application/ld+json" nonce={(await headers()).get("x-nonce") ?? undefined} suppressHydrationWarning dangerouslySetInnerHTML={{ __html: facts(shop, view) }} />}
      <Storefront shop={shop} media="/media/" base="" view={view} checkout={(await checkoutOptions(shop.id)).open} />
    </>
  );
}
