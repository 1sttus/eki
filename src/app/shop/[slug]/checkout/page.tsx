import { redirect } from "next/navigation";
import { shopUrl } from "@/lib/shop-url";

/** Checkout has moved to the app address, where people sign in. The bag there comes from the shop's own page. */
export default async function Page({ params }: { params: Promise<{ slug: string }> }) {
  redirect(shopUrl((await params).slug));
}
