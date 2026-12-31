import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { marketUrl } from "@/lib/shop-url";
import { SignUpForm } from "@/modules/accounts/forms";
import { afterSignIn } from "@/modules/accounts/join";
import { getPerson } from "@/modules/accounts/session";

export const metadata: Metadata = { title: "Create your account" };
export default async function Page({ searchParams }: { searchParams: Promise<{ shop?: string; join?: string; next?: string }> }) {
  const query = await searchParams;
  const shop = typeof query.shop === "string" ? query.shop.trim().slice(0, 60) : null;
  // The form for naming a shop sends its box even when it is empty.
  const next = afterSignIn(query) ?? (shop === "" ? "/new" : null);
  if (await getPerson()) redirect(next ?? (shop ? `/new?${new URLSearchParams({ shop })}` : "/"));
  return <SignUpForm policies={marketUrl("/policies")} shop={shop ?? ""} join={next} buying={Boolean(next?.startsWith("/buy/"))} />;
}
