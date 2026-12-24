import type { Metadata } from "next";
import { notFound, permanentRedirect } from "next/navigation";
import { env } from "@/lib/env";
import { urlFor } from "@/lib/hosts";
import { getOpenShop } from "@/modules/storefront/service";
import { Storefront } from "@/modules/storefront/storefront";

type Props = { params: Promise<{ slug: string }> };

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const shop = await getOpenShop((await params).slug);
  if (!shop) return { title: "No shop here yet", robots: { index: false } };
  const description = shop.profile.headline || shop.profile.description.slice(0, 160) || `Shop online at ${shop.name}`;
  return { title: { absolute: shop.name }, description, alternates: { canonical: urlFor(env.baseDomain, shop.slug) }, openGraph: { title: shop.name, description } };
}

export default async function Page({ params }: Props) {
  const shop = await getOpenShop((await params).slug);
  if (!shop) notFound();
  if (shop.moved) permanentRedirect(urlFor(env.baseDomain, shop.slug));
  return <Storefront shop={shop} media="/media/" />;
}
